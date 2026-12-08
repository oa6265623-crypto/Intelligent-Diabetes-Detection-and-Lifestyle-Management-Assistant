import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.main import app
from app.database.session import Base, get_db
from app.core.security import get_password_hash

# In-memory SQLite for high-speed automated unit testing
SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

def test_registration_and_duplicate_prevention():
    payload = {
        "name": "Test Patient",
        "email": "test@university.edu",
        "password": "SecurePassword123!",
        "age": 42,
        "height": 175.0,
        "weight": 82.0,
        "family_history": True,
        "physical_activity": "light",
        "smoking_status": "never",
        "preferred_language": "en"
    }
    # 1. Success registration
    res1 = client.post("/api/auth/register", json=payload)
    assert res1.status_code == 200
    assert "access_token" in res1.json()
    assert res1.json()["user"]["email"] == "test@university.edu"

    # 2. Duplicate email rejected
    res2 = client.post("/api/auth/register", json=payload)
    assert res2.status_code == 400
    assert "already exists" in res2.json()["detail"]

def test_login_flow():
    # Register first
    client.post("/api/auth/register", json={
        "name": "Login User",
        "email": "login@university.edu",
        "password": "Password2026!",
        "age": 35,
        "height": 170.0,
        "weight": 70.0,
        "family_history": False,
        "physical_activity": "moderate",
        "preferred_language": "en"
    })

    # Successful login
    success_res = client.post("/api/auth/login", json={
        "email": "login@university.edu",
        "password": "Password2026!"
    })
    assert success_res.status_code == 200
    assert "access_token" in success_res.json()

    # Failed login with wrong password
    fail_res = client.post("/api/auth/login", json={
        "email": "login@university.edu",
        "password": "WrongPassword!"
    })
    assert fail_res.status_code == 401

def test_reading_creation_and_interpretation():
    # Register & get token
    reg = client.post("/api/auth/register", json={
        "name": "Reading User",
        "email": "reading@university.edu",
        "password": "Password2026!",
        "age": 30,
        "height": 175.0,
        "weight": 75.0,
        "family_history": False,
        "physical_activity": "moderate",
        "preferred_language": "en"
    }).json()
    token = reg["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Post fasting normal reading
    res = client.post("/api/readings", headers=headers, json={
        "glucose_value": 92.0,
        "glucose_unit": "mg/dL",
        "measurement_timing": "fasting",
        "notes": "Morning test"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["glucose_value"] == 92.0
    assert data["interpretation"]["category"] == "normal"

    # Retrieve readings
    get_res = client.get("/api/readings", headers=headers)
    assert get_res.status_code == 200
    assert len(get_res.json()) == 1

def test_ml_risk_assessment_endpoint():
    reg = client.post("/api/auth/register", json={
        "name": "ML User",
        "email": "ml@university.edu",
        "password": "Password2026!",
        "age": 55,
        "height": 170.0,
        "weight": 95.0,
        "family_history": True,
        "physical_activity": "sedentary",
        "preferred_language": "en"
    }).json()
    token = reg["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    risk_res = client.post("/api/risk-assessment", headers=headers, json={
        "age": 55,
        "bmi": 32.8,
        "family_history": True,
        "physical_activity": "sedentary",
        "systolic_bp": 140.0,
        "fasting_glucose": 118.0
    })
    assert risk_res.status_code == 200
    risk_data = risk_res.json()
    assert 0.0 <= risk_data["probability"] <= 1.0
    assert risk_data["risk_category"] in ("low", "moderate", "high")
    assert len(risk_data["factors_explanation"]) > 0
    assert len(risk_data["recommendations"]) > 0

def test_chatbot_emergency_trigger():
    res = client.post("/api/chat/message", json={
        "message": "I feel faint, this is an emergency!",
        "language": "en"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["is_emergency_alert"] is True
    assert "EMERGENCY" in data["content"]
