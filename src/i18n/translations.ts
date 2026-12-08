export const translations = {
  en: {
    appTitle: "Intelligent Diabetes Detection & Lifestyle Assistant",
    appSubtitle: "Smart Diabetes Care & AI Risk Analysis • Egypt",
    disclaimerShort: "Educational & Self-Management Tool Only — Not a clinical diagnostic device. Consult a physician for medical advice.",
    disclaimerFull: "Medical Disclaimer: This platform provides AI-based risk estimation, blood glucose tracking, and lifestyle guidance for educational and self-management support. It does not replace a licensed physician or medical diagnosis. Never alter prescribed medication or insulin doses without medical supervision.",
    
    // Nav
    nav: {
      landing: "Home",
      dashboard: "Dashboard",
      riskAssessment: "Risk Assessment",
      dailyTracking: "Blood Sugar Tracking",
      mealAssistant: "Meal & Lifestyle",
      chatbot: "Bilingual Assistant",
      history: "Reading History & Reports",
      education: "Health Education",
      profile: "Profile & Settings",
      admin: "Admin Console",
      login: "Sign In",
      register: "Register",
      logout: "Sign Out",
      getStarted: "Get Started",
      quickAdd: "Log Glucose",
    },

    // Landing Page
    landing: {
      heroBadge: "Smart Diabetes Care • AI Risk Analysis & Egypt Emergency Support",
      heroTitle: "Intelligent Diabetes Risk Detection & Lifestyle Management",
      heroDesc: "An integrated healthcare platform combining trained Random Forest AI risk estimation, structured blood glucose tracking, Egyptian & Mediterranean meal guidance, and Egypt emergency protocols in Arabic and English.",
      startBtn: "Start Assessment Now",
      exploreBtn: "Explore Features",
      viewDashboardBtn: "Open Dashboard",
      keyPillars: "Key System Capabilities",
      features: {
        f1Title: "Machine Learning Risk Estimation",
        f1Desc: "Trained Random Forest classification pipeline analyzing age, BMI, family history, and physical metrics with transparent probability scoring.",
        f2Title: "Daily Glucose Tracking & Analytics",
        f2Desc: "Interactive multi-period tracking with unit conversion (mg/dL and mmol/L), contextual timing analysis, and Chart.js trend visualizations.",
        f3Title: "Personalized Lifestyle & Nutrition",
        f3Desc: "Tailored Mediterranean and Middle Eastern meal suggestions categorized into Breakfast, Lunch, and Dinner with portion awareness.",
        f4Title: "Emergency Guidance & Bilingual Chatbot",
        f4Desc: "Deterministic emergency workflows for acute hypoglycemia and hyperglycemia, supported in Arabic (RTL) and English without clinical guesswork.",
        f5Title: "Searchable History & PDF Export",
        f5Desc: "Filter by timing and risk category, review longitudinal records, and generate audit-ready clinical report summaries with disclaimers.",
        f6Title: "Health Education & Evidence Tips",
        f6Desc: "Curated, citation-attributed knowledge articles covering glycemic index, physical activity routines, sleep impact, and regular medical checkups."
      },
      howItWorksTitle: "How the System Works",
      howItWorksSubtitle: "Four systematic steps from user registration to automated trend analytics and lifestyle coaching.",
      step1: "1. Profile & Vitals Setup",
      step1Desc: "Input biometric attributes including age, height, weight, activity level, and family medical background.",
      step2: "2. ML Risk Classification",
      step2Desc: "Our Random Forest model evaluates predictive features to output transparent risk estimates and actionable lifestyle factors.",
      step3: "3. Routine Glucose Logging",
      step3Desc: "Record fasting or post-meal values with automatic unit normalization and contextual safety interpretations.",
      step4: "4. Ongoing Analytics & Support",
      step4Desc: "Access longitudinal trends, culturally adaptable meal plans, bilingual chatbot assistance, and downloadable medical logs."
    },

    // Auth
    auth: {
      loginTitle: "Sign in to Your Health Portal",
      loginDesc: "Access your personalized dashboard, tracking history, and ML risk evaluation.",
      registerTitle: "Create Your Account",
      registerDesc: "Join the platform to track blood glucose and access AI risk estimation.",
      fullName: "Full Name",
      email: "Email Address",
      password: "Password",
      confirmPassword: "Confirm Password",
      age: "Age (years)",
      height: "Height (cm)",
      weight: "Weight (kg)",
      bmiComputed: "Calculated BMI",
      familyHistory: "Family History of Diabetes",
      familyHistoryYes: "Yes, immediate family member diagnosed",
      familyHistoryNo: "No known family history",
      physicalActivity: "Physical Activity Level",
      actSedentary: "Sedentary (Little or no exercise)",
      actLight: "Light (Exercise 1-3 days/week)",
      actModerate: "Moderate (Exercise 3-5 days/week)",
      actActive: "Active (Hard exercise 6-7 days/week)",
      smokingStatus: "Smoking Status",
      smokeNever: "Never smoked",
      smokeFormer: "Former smoker",
      smokeCurrent: "Current smoker",
      prefLanguage: "Preferred Interface Language",
      termsConsent: "I understand this platform is for educational and self-monitoring purposes and agree to the Privacy Policy.",
      submitLogin: "Sign In",
      submitRegister: "Create Account & Proceed to Risk Assessment",
      noAccount: "Don't have an account?",
      hasAccount: "Already registered?",
      loginDemoHint: "Demo Access: Click one of the quick test accounts below or register a new one.",
      demoUserBtn: "Quick Fill: Patient Demo",
      demoAdminBtn: "Quick Fill: Admin Demo",
      emailRequired: "Valid email is required",
      passMismatch: "Passwords do not match",
      passLength: "Password must be at least 8 characters",
      consentRequired: "You must accept the educational disclaimer and privacy policy",
      forgotPassword: "Forgot password?",
      forgotPasswordTitle: "Reset Password",
      forgotPasswordDesc: "Enter your registered email to receive a 6-digit verification code via Gmail to reset your password.",
      sendResetCode: "Send Verification Code",
      verifyEmailTitle: "Confirm Your Email",
      verifyEmailDesc: "We've sent a 6-digit confirmation code to your email. You must verify your account before accessing the platform.",
      enterCode: "Enter 6-Digit Code",
      verifyAndLogin: "Verify & Enter",
      resendCode: "Resend Code",
      codeSentTo: "Verification code sent to",
      newPassword: "New Password",
      confirmNewPassword: "Confirm New Password",
      resetPasswordSubmit: "Update Password & Sign In",
      backToLogin: "Back to Sign In",
      unverifiedAccount: "This account is not activated yet. A confirmation email was sent to your inbox.",
      verifyNow: "Verify Account Now"
    },

    // Dashboard
    dashboard: {
      title: "Health Management Dashboard",
      welcomeBack: "Welcome back",
      lastLogged: "Last reading logged",
      never: "No readings yet",
      emptyStateReadings: "No glucose readings recorded yet. Click 'Add New Reading' to start tracking your metabolic trends.",
      summary: {
        latestReading: "Latest Blood Glucose",
        riskScore: "ML Diabetes Risk Score",
        totalReadings: "Total Logs Recorded",
        avgGlucose: "7-Day Glucose Average",
        todayStatus: "Today's Status",
        loggedToday: "Logged Today",
        pendingLog: "Reading Pending"
      },
      charts: {
        trendTitle: "Blood Glucose Trajectory Over Time",
        trendSubtitle: "Continuous trend line with target fasting threshold (70-100 mg/dL)",
        barTitle: "Readings Comparison by Measurement Timing",
        barSubtitle: "Average glucose levels across fasting, post-prandial, and bedtime",
        pieTitle: "Clinical Reading Distribution",
        pieSubtitle: "Percentage of logs categorized into hypoglycemia, normal, and elevated",
        filter7Days: "Last 7 Days",
        filter14Days: "Last 14 Days",
        filter30Days: "Last 30 Days",
        filterAll: "All Time",
      },
      quickActionsTitle: "Immediate Actions",
      logReadingAction: "Add New Reading",
      viewHistoryAction: "Inspect Log History",
      openMealsAction: "Nutrition Planner",
      openChatbotAction: "Clinical Chatbot",
      viewTipsAction: "Evidence Health Tips"
    },

    // Risk Assessment
    risk: {
      title: "Machine Learning Diabetes Risk Assessment",
      subtitle: "Random Forest Classifier Pipeline • Predictive Biometric Scoring",
      pipelineVersion: "Model: Random Forest v1.4.2 (scikit-learn)",
      modeTrained: "Trained Model Active",
      modeDemo: "Demonstration Fallback Mode",
      intro: "This risk estimation tool uses a Random Forest classifier trained on validated biometric indicators (Age, BMI, Family History, Activity Level, Blood Pressure, Fasting Glucose). It produces an estimated probability of diabetes risk.",
      disclaimerNotice: "Clinical Notice: This assessment provides academic risk stratification and is NOT a diagnostic lab test (such as HbA1c or Oral Glucose Tolerance Test).",
      runBtn: "Execute Machine Learning Assessment",
      recalculateBtn: "Update & Re-evaluate",
      resultsTitle: "Assessment Outcome",
      estimatedProbability: "Calculated Probability",
      riskLevel: "Risk Stratification",
      levelLow: "Low Estimated Risk",
      levelModerate: "Moderate Estimated Risk",
      levelHigh: "Elevated Risk Concern",
      factorsIdentified: "Primary Predictive Contributing Factors",
      recommendationsTitle: "Evidence-Based Lifestyle Recommendations",
      formFields: {
        age: "Current Age (Years)",
        bmi: "Body Mass Index (BMI kg/m²)",
        familyHistory: "First-Degree Family History",
        physicalActivity: "Routine Physical Activity",
        systolicBP: "Resting Systolic Blood Pressure (mmHg - optional)",
        fastingGlucose: "Recent Fasting Glucose (mg/dL - optional)"
      }
    },

    // Daily Tracking
    tracking: {
      title: "Daily Blood Sugar Analysis & Tracking",
      subtitle: "Log your blood glucose measurements with clinical timing context and lifestyle vitals.",
      formTitle: "Record New Measurement",
      glucoseValue: "Blood Glucose Value",
      unit: "Unit of Measurement",
      timing: "Measurement Timing",
      timings: {
        fasting: "Fasting (Upon waking, ≥8 hrs fasting)",
        before_meal: "Pre-Prandial (Before a meal)",
        after_meal: "Post-Prandial (1-2 hours after meal)",
        bedtime: "Bedtime (Before sleep)",
        random: "Random (Any other time)"
      },
      dateTime: "Date & Time",
      weightOptional: "Weight (kg, optional)",
      sleepOptional: "Sleep Duration (hours, optional)",
      stressOptional: "Stress Level (optional)",
      stressLow: "Low / Relaxed",
      stressModerate: "Moderate",
      stressHigh: "High / Stressed",
      notesOptional: "Notes (e.g. food eaten, illness, medication)",
      saveBtn: "Analyze & Save Reading",
      interpretationTitle: "Automated Reading Analysis",
      categories: {
        hypoglycemia: "Low (Hypoglycemia) <70 mg/dL",
        normal: "Normal Physiological Range",
        elevated: "Elevated (Pre-Diabetic Range)",
        high: "High Hyperglycemia",
        critical_high: "Critically High (>250 mg/dL)"
      },
      conversionNotice: "Values are stored normalized in mg/dL and can be viewed in either mg/dL or mmol/L at any time (1 mmol/L ≈ 18 mg/dL)."
    },

    // Meal Assistant
    meals: {
      title: "Personalized Meal & Lifestyle Assistant",
      subtitle: "Evidence-based, culturally adaptable balanced nutrition for stable glycemic control.",
      disclaimer: "Nutritional Advisory: These meal templates provide balanced whole-food inspiration with low to moderate glycemic impact. They do not replace personalized medical nutrition therapy (MNT) provided by a registered dietitian.",
      breakfast: "Breakfast Suggestions",
      lunch: "Lunch Suggestions",
      dinner: "Dinner Suggestions",
      ingredients: "Key Ingredients",
      portionReminder: "Portion Awareness & Fiber Balance",
      alternatives: "Dietary Preferences & Swaps",
      culturalNote: "Regional & Cultural Adaptability",
      glycemicTag: "Glycemic Impact"
    },

    // Chatbot
    chat: {
      title: "Bilingual Health Assistant & Emergency Guidance",
      subtitle: "Predefined clinical safety workflows and conversational guidance in Arabic & English.",
      disclaimer: "Emergency Warning: This assistant is not an emergency dispatcher or diagnostic device. In any medical emergency in Egypt, immediately call Ambulance (123) or Critical Care (137).",
      quickActions: "Quick Assistant Actions",
      qaEmergency: "🚨 Egypt Emergency Guide (123)",
      qaLastReading: "📊 Last Glucose Reading",
      qaTodayMeals: "🥗 Today's Meal Plan",
      qaCallDoctor: "📞 Egypt Emergency (123 / 137 / 105)",
      qaAbout: "ℹ️ About the Platform",
      qaEducation: "📚 General Health Advice",
      inputPlaceholder: "Type your health inquiry here...",
      sendBtn: "Send",
      emergencyModalTitle: "Emergency Glucose Safety Protocols (Egypt)",
      selectEmergencyType: "Select Your Immediate Situation:",
      lowSugarConcern: "Severe Low Blood Sugar (Hypoglycemia < 70 mg/dL)",
      highSugarConcern: "Severe High Blood Sugar (Hyperglycemia > 250 mg/dL)",
      emergencyNumberNotice: "Egypt Emergency Hotlines: 123 (Ambulance) • 137 (Critical Care) • 105 (Ministry of Health)",
      neverSwallowWarning: "CRITICAL: If the person is confused, convulsing, or unconscious, DO NOT give food or liquids into their mouth. Call Egyptian Ambulance (123) immediately."
    },

    // History & Reports
    history: {
      title: "Reading History & Clinical Export",
      subtitle: "Search, filter, inspect longitudinal measurements, and export audit-ready PDF records.",
      filterTiming: "Filter by Timing",
      filterCategory: "Filter by Category",
      searchPlaceholder: "Search notes or dates...",
      allTimings: "All Timings",
      allCategories: "All Statuses",
      exportPdfBtn: "Export Medical PDF Report",
      tableHeader: {
        dateTime: "Date & Time",
        glucose: "Blood Glucose",
        timing: "Timing Context",
        status: "Classification",
        notes: "Notes",
        actions: "Actions"
      },
      noResults: "No readings match the chosen search criteria.",
      viewDetails: "View Details",
      deleteConfirm: "Are you sure you want to delete this glucose log?",
      detailsModalTitle: "Reading Audit Details",
      pdfGenerating: "Generating PDF..."
    },

    // Education
    education: {
      title: "Health Education & Clinical Evidence",
      subtitle: "Peer-reviewed, citation-backed knowledge articles on metabolic health.",
      searchPlaceholder: "Search health topics...",
      allCategories: "All Categories",
      dailyTipTitle: "Today's Evidence-Based Metabolic Tip",
      readMore: "Read Article",
      author: "Reviewed by",
      readTime: "min read",
      source: "Scientific Source",
      backToList: "Back to Articles"
    },

    // Profile
    profile: {
      title: "User Profile & System Settings",
      subtitle: "Manage personal biometric vitals, language preferences, and privacy controls.",
      personalInfo: "Personal Biometric Information",
      saveChanges: "Save Profile Changes",
      languagePref: "Interface Language & Layout",
      securitySettings: "Security & Credentials",
      changePassword: "Change Password",
      currentPassword: "Current Password",
      newPassword: "New Password",
      updatePasswordBtn: "Update Password",
      privacySection: "Privacy & Data Sovereign Rights",
      privacyNotice: "Under educational project guidelines, your records are kept strictly private to your authenticated account.",
      deleteAccountBtn: "Request Data & Account Deletion",
      deleteWarning: "This will permanently purge your account, glucose logs, risk evaluations, and chat history. This action cannot be undone."
    },

    // Admin Dashboard
    admin: {
      title: "System Administration & Health Console",
      subtitle: "Role-based control for user accounts, health articles, tips, and server diagnostic metrics.",
      stats: {
        totalUsers: "Registered Patients & Users",
        totalReadings: "Cumulative Glucose Logs",
        totalAssessments: "ML Risk Assessments Run",
        activeArticles: "Published Health Articles",
        systemStatus: "Backend API Health"
      },
      tabs: {
        users: "User Management",
        articles: "Content & Education",
        tips: "Daily Tips",
        config: "Emergency Hotline Configuration",
        health: "System Diagnostics & ML Artifacts"
      },
      tableUser: {
        name: "Name",
        email: "Email",
        role: "Role",
        joined: "Joined Date",
        actions: "Actions"
      },
      makeAdmin: "Promote to Admin",
      removeAdmin: "Revoke Admin",
      deleteUser: "Delete User",
      createNewArticle: "Publish New Article",
      emergencyContactLabel: "Local Emergency Service Dispatch Number",
      saveConfig: "Save System Settings",
      apiStatus: "API Connection Status",
      mlModelStatus: "Random Forest Model Artifact: joblib model loaded (Pima / Scikit-Learn)",
      fastApiEndpoint: "FastAPI REST Server Target"
    },

    common: {
      loading: "Loading...",
      saved: "Saved successfully",
      error: "An error occurred",
      cancel: "Cancel",
      delete: "Delete",
      confirm: "Confirm",
      close: "Close",
      view: "View",
      edit: "Edit",
      mgdl: "mg/dL",
      mmoll: "mmol/L",
      statusHealthy: "Operational",
      connected: "Connected",
      simulated: "Client Sandbox Mode",
      switchLanguage: "العربية"
    }
  },

  ar: {
    appTitle: "المساعد الذكي للكشف عن السكري وإدارة نمط الحياة",
    appSubtitle: "رعاية ذكية لمرضى السكري وتحليل المخاطر • مصر",
    disclaimerShort: "أداة تعليمية ومتابعة ذاتية فقط — ليست بديلاً عن التشخيص الطبي. استشر طبيبك دائماً.",
    disclaimerFull: "إخلاء مسؤولية طبي: هذه المنصة مخصصة للتوعية وتقدير مخاطر السكري ومتابعة القراءات وإرشادات نمط الحياة، ولا تغني عن استشارة الطبيب المختص أو التشخيص المعملي. لا تعدّل جرعات أدويتك أو الإنسولين بدون إشراف طبي.",

    // Nav
    nav: {
      landing: "الرئيسية",
      dashboard: "لوحة التحكم",
      riskAssessment: "تقييم المخاطر (AI)",
      dailyTracking: "تتبع سكر الدم",
      mealAssistant: "الوجبات ونمط الحياة",
      chatbot: "المساعد الصحي",
      history: "السجل والتقارير الطبية",
      education: "التثقيف الصحي",
      profile: "الملف الشخصي والإعدادات",
      admin: "صفحة الأدمن",
      login: "تسجيل الدخول",
      register: "إنشاء حساب",
      logout: "تسجيل الخروج",
      getStarted: "ابدأ الآن",
      quickAdd: "تسجيل قراءة",
    },

    // Landing Page
    landing: {
      heroBadge: "رعاية ذكية لمرضى السكري • مصر",
      heroTitle: "الكشف الذكي عن مخاطر السكري وإدارة نمط الحياة المتوازن",
      heroDesc: "منصة صحية متكاملة تجمع بين الذكاء الاصطناعي (Random Forest) لتقدير احتمالية الإصابة بالسكري، وتتبع قراءات سكر الدم اليومية، وخطط الوجبات المصرية والعربية المتوازنة، وأرقام وإرشادات الطوارئ في مصر.",
      startBtn: "ابدأ تقييم المخاطر الآن",
      exploreBtn: "استكشف ميزات النظام",
      viewDashboardBtn: "فتح لوحة التحكم",
      keyPillars: "القدرات الأساسية للنظام",
      features: {
        f1Title: "تقدير المخاطر بتعلم الآلة",
        f1Desc: "نموذج تصنيف Random Forest مدرّب يحلل العمر، مؤشر كتلة الجسم، التاريخ العائلي، ومعدل النشاط البدني مع درجات احتمالية شفافة.",
        f2Title: "تتبع قراءات السكر والتحليلات البيانية",
        f2Desc: "تسجيل متعدد الفترات مع تحويل تلقائي بين (mg/dL و mmol/L)، وتفسير سريري للسياق، ورسوم بيانية تفاعلية بواسطة Chart.js.",
        f3Title: "تغذية متوازنة ملائمة لثقافتنا",
        f3Desc: "اقتراحات وجبات إفطار وغداء وعشاء متوافقة مع الأطباق العربية والشرقية، مع تنبيهات لحجم الحصص والتوازن الغذائي.",
        f4Title: "إرشادات الطوارئ ومساعد محادثة ذكي",
        f4Desc: "مسارات طوارئ محددة مسبقاً للتعامل الآمن مع هبوط السكر الحاد أو ارتفاعه، بدعم كامل للغة العربية واتجاه اليمين إلى اليسار (RTL).",
        f5Title: "سجل مفصل وتصدير تقارير PDF",
        f5Desc: "تصفية القراءات حسب التوقيت والحالة، واستعراض التطور الزمني، وتوليد تقرير طبي موثق بصيغة PDF مع إخلاء المسؤولية.",
        f6Title: "مكتبة تثقيف صحي ونصائح يومية",
        f6Desc: "مقالات طبية معتمدة بمراجع علمية تغطي المؤشر الجلايسيمي، والتمارين الرياضية، وأثر النوم والتوتر، وأهمية المتابعة الدورية."
      },
      howItWorksTitle: "كيف يعمل النظام؟",
      howItWorksSubtitle: "أربع خطوات علمية تبدأ من تسجيل بياناتك الشخصية وحتى التحليل الزمني المستمر والتوجيه الصحي.",
      step1: "1. إدخال المؤشرات الحيوية",
      step1Desc: "أدخل قياساتك الأساسية بما في ذلك العمر، الطول، الوزن، مستوى النشاط البدني، والتاريخ العائلي للسكري.",
      step2: "2. التقييم بخوارزمية تعلم الآلة",
      step2Desc: "يقوم نموذج Random Forest بتحليل المتغيرات لتقديم تقدير شفاف لاحتمالية الخطر مع توضيح العوامل المؤثرة.",
      step3: "3. التسجيل اليومي لقراءات السكر",
      step3Desc: "سجّل قراءات الصيام أو بعد الوجبات مع تحويل الوحدات تلقائياً والحصول على تفسير إرشادي مباشر.",
      step4: "4. التوجيه المستمر والتقارير",
      step4Desc: "استعرض الرسوم البيانية الزمنية، واقتراحات الوجبات، وتحدث مع المساعد الآلي، وحمّل تقريرك الطبي بصيغة PDF."
    },

    // Auth
    auth: {
      loginTitle: "تسجيل الدخول إلى بوابتك الصحية",
      loginDesc: "تابع قراءاتك، وتحليلاتك، وتقييم مخاطر السكري المخصص لك.",
      registerTitle: "إنشاء حساب جديد",
      registerDesc: "انضم إلى المنصة للاستفادة من تقنيات الذكاء الاصطناعي في إدارة صحتك الأيضية.",
      fullName: "الاسم الكامل",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      confirmPassword: "تأكيد كلمة المرور",
      age: "العمر (بالسنوات)",
      height: "الطول (سم)",
      weight: "الوزن (كجم)",
      bmiComputed: "مؤشر كتلة الجسم المحسوب (BMI)",
      familyHistory: "تاريخ عائلي للإصابة بالسكري",
      familyHistoryYes: "نعم، يوجد أقارب من الدرجة الأولى مصابون",
      familyHistoryNo: "لا يوجد تاريخ عائلي معروف",
      physicalActivity: "مستوى النشاط البدني",
      actSedentary: "خامل (قليل أو بدون تمرين)",
      actLight: "خفيف (تمرين 1-3 أيام أسبوعياً)",
      actModerate: "متوسط (تمرين 3-5 أيام أسبوعياً)",
      actActive: "نشط (تمرين شاق 6-7 أيام أسبوعياً)",
      smokingStatus: "حالة التدخين",
      smokeNever: "لم أدخن أبداً",
      smokeFormer: "مدخن سابق",
      smokeCurrent: "مدخن حالياً",
      prefLanguage: "اللغة المفضلة للنظام",
      termsConsent: "أفهم أن هذا النظام مخصص للأغراض التعليمية والإدارة الذاتية فقط، وأوافق على سياسة الخصوصية.",
      submitLogin: "تسجيل الدخول",
      submitRegister: "إنشاء الحساب وبدء تقييم المخاطر",
      noAccount: "ليس لديك حساب؟",
      hasAccount: "لديك حساب بالفعل؟",
      loginDemoHint: "حسابات تجريبية سريعة: انقر لتعبئة بيانات المريض أو المشرف فوراً.",
      demoUserBtn: "تجربة سريعة: حساب مريض",
      demoAdminBtn: "تجربة سريعة: حساب مشرف",
      emailRequired: "البريد الإلكتروني مطلوب وصحيح",
      passMismatch: "كلمتا المرور غير متطابقتين",
      passLength: "يجب ألا تقل كلمة المرور عن 8 أحرف",
      consentRequired: "يجب الموافقة على إخلاء المسؤولية التعليمي وسياسة الخصوصية",
      forgotPassword: "هل نسيت كلمة المرور؟",
      forgotPasswordTitle: "استعادة كلمة المرور",
      forgotPasswordDesc: "أدخل بريدك الإلكتروني وسنرسل لك رمز تحقق مكوّن من 6 أرقام عبر Gmail لإعادة تعيين كلمة المرور.",
      sendResetCode: "إرسال رمز التحقق",
      verifyEmailTitle: "تأكيد البريد الإلكتروني",
      verifyEmailDesc: "تم إرسال رمز تأكيد مكوّن من 6 أرقام إلى بريدك الإلكتروني. يجب تأكيد الحساب لتتمكن من الدخول للمنصة.",
      enterCode: "أدخل رمز التحقق (6 أرقام)",
      verifyAndLogin: "تأكيد الرمز والدخول",
      resendCode: "إعادة إرسال الرمز",
      codeSentTo: "تم إرسال الرمز إلى",
      newPassword: "كلمة المرور الجديدة",
      confirmNewPassword: "تأكيد كلمة المرور الجديدة",
      resetPasswordSubmit: "تحديث كلمة المرور والدخول",
      backToLogin: "العودة لتسجيل الدخول",
      unverifiedAccount: "هذا الحساب لم يتم تفعيله بعد. تم إرسال رمز التحقق إلى بريدك الإلكتروني.",
      verifyNow: "تفعيل الحساب الآن"
    },

    // Dashboard
    dashboard: {
      title: "لوحة متابعة المؤشرات الصحية",
      welcomeBack: "أهلاً بك مجدداً",
      lastLogged: "آخر قراءة مسجلة",
      never: "لم تُسجل قراءات بعد",
      emptyStateReadings: "لا توجد قراءات لسكر الدم مسجلة حتى الآن. انقر على 'تسجيل قراءة جديدة' لبدء التتبع الأيضي.",
      summary: {
        latestReading: "آخر قراءة لسكر الدم",
        riskScore: "تقدير المخاطر بالذكاء الاصطناعي",
        totalReadings: "إجمالي القراءات المسجلة",
        avgGlucose: "متوسط السكر لـ 7 أيام",
        todayStatus: "حالة اليوم",
        loggedToday: "تم التسجيل اليوم",
        pendingLog: "بانتظار قراءة اليوم"
      },
      charts: {
        trendTitle: "مسار قراءات سكر الدم عبر الزمن",
        trendSubtitle: "رسم بياني خطي مستمر مع خط النطاق المستهدف للصيام (70-100 mg/dL)",
        barTitle: "مقارنة القراءات حسب توقيت القياس",
        barSubtitle: "متوسط مستويات السكر أثناء الصيام، بعد الوجبات، وقبل النوم",
        pieTitle: "التوزيع السريري للقراءات",
        pieSubtitle: "النسبة المئوية للقراءات المصنفة (هبوط، طبيعي، مرتفع)",
        filter7Days: "آخر 7 أيام",
        filter14Days: "آخر 14 يوماً",
        filter30Days: "آخر 30 يوماً",
        filterAll: "كافة السجلات",
      },
      quickActionsTitle: "إجراءات سريعة",
      logReadingAction: "إضافة قراءة جديدة",
      viewHistoryAction: "سجل القراءات الكامل",
      openMealsAction: "مساعد التغذية الصحية",
      openChatbotAction: "المساعد الذكي للطوارئ",
      viewTipsAction: "نصائح اليوم الطبية"
    },

    // Risk Assessment
    risk: {
      title: "تقييم مخاطر السكري بنموذج تعلم الآلة",
      subtitle: "خوارزمية Random Forest • تحليل المؤشرات الحيوية التنبؤية",
      pipelineVersion: "النموذج: Random Forest v1.4.2 (scikit-learn)",
      modeTrained: "النموذج المدرّب يعمل حالياً",
      modeDemo: "وضع المحاكاة التجريبي",
      intro: "تستخدم هذه الأداة خوارزمية Random Forest المدرّبة على مؤشرات حيوية مثبتة علمياً (العمر، كتلة الجسم، التاريخ العائلي، النشاط البدني، ضغط الدم، وسكر الصيام) لحساب الاحتمالية التقديرية للإصابة.",
      disclaimerNotice: "تنبيه سريري: يقدم هذا التقييم تصنيفاً أكاديمياً للمخاطر ولا يعد اختباراً تشخيصياً مخبرياً (مثل تحليل التراكمي HbA1c أو فحص تحمل الجلوكوز).",
      runBtn: "تنفيذ تقييم الذكاء الاصطناعي",
      recalculateBtn: "تحديث البيانات وإعادة التقييم",
      resultsTitle: "نتيجة التقييم التقديري",
      estimatedProbability: "الاحتمالية المحسوبة",
      riskLevel: "مستوى الخطر المقدر",
      levelLow: "مستوى خطر منخفض",
      levelModerate: "مستوى خطر متوسط",
      levelHigh: "مستوى خطر مرتفع يستدعي الانتباه",
      factorsIdentified: "أبرز العوامل المؤثرة المحددة",
      recommendationsTitle: "توصيات علمية لتعديل نمط الحياة",
      formFields: {
        age: "العمر الحالي (سنوات)",
        bmi: "مؤشر كتلة الجسم (BMI كجم/م²)",
        familyHistory: "تاريخ عائلي من الدرجة الأولى",
        physicalActivity: "النشاط البدني المعتاد",
        systolicBP: "ضغط الدم الانقباضي (اختياري - mmHg)",
        fastingGlucose: "سكر الصيام الأخير (اختياري - mg/dL)"
      }
    },

    // Daily Tracking
    tracking: {
      title: "تسجيل وتحليل سكر الدم اليومي",
      subtitle: "سجّل قراءاتك مع تحديد توقيت القياس والعوامل الحيوية المصاحبة.",
      formTitle: "تسجيل قياس جديد",
      glucoseValue: "قيمة سكر الدم",
      unit: "وحدة القياس",
      timing: "توقيت القياس",
      timings: {
        fasting: "صائم (فور الاستيقاظ، صيام ≥ 8 ساعات)",
        before_meal: "قبل الوجبة (Pre-Prandial)",
        after_meal: "بعد الوجبة بساعتين (Post-Prandial)",
        bedtime: "قبل النوم",
        random: "عشوائي (في أي وقت آخر)"
      },
      dateTime: "تاريخ وتوقيت القياس",
      weightOptional: "الوزن الحالي (كجم، اختياري)",
      sleepOptional: "ساعات النوم السابقة (اختياري)",
      stressOptional: "مستوى التوتر والضغط العصبي",
      stressLow: "منخفض / مرتاح",
      stressModerate: "متوسط",
      stressHigh: "مرتفع / توتر شديد",
      notesOptional: "ملاحظات (مثل طبيعة الطعام، وعكة صحية، أدوية)",
      saveBtn: "تحليل وحفظ القراءة",
      interpretationTitle: "التحليل التوجيهي للقراءة",
      categories: {
        hypoglycemia: "منخفض (هبوط سكر) أقل من 70 mg/dL",
        normal: "نطاق طبيعي ومثالي",
        elevated: "مرتفع نوعاً ما (مرحلة ما قبل السكري)",
        high: "ارتفاع ملحوظ في سكر الدم",
        critical_high: "ارتفاع حاد وحرج (> 250 mg/dL)"
      },
      conversionNotice: "تُحفظ القراءات داخلياً بصيغة mg/dL ويمكنك عرضها في أي وقت بـ mg/dL أو mmol/L (كل 1 mmol/L يعادل حوالي 18 mg/dL)."
    },

    // Meal Assistant
    meals: {
      title: "مساعد الوجبات المتوازنة ونمط الحياة",
      subtitle: "خيارات غذائية صحية قائمة على الأدلة وملائمة ثقافياً لاستقرار مستويات السكر.",
      disclaimer: "إرشاد غذائي: هذه النماذج مصممة لتحفيز الغذاء المتوازن ذي المؤشر الجلايسيمي المنخفض. لا تُغني عن استشارة أخصائي التغذية العلاجية المعتمد للحالات السريرية الخاصة.",
      breakfast: "مقترحات الإفطار",
      lunch: "مقترحات الغداء",
      dinner: "مقترحات العشاء",
      ingredients: "المكونات الأساسية",
      portionReminder: "حجم الحصة والتوازن الليفي",
      alternatives: "البدائل والخيارات المرنة",
      culturalNote: "الملاءمة الثقافية والمطبخ العربي",
      glycemicTag: "التأثير الجلايسيمي"
    },

    // Chatbot
    chat: {
      title: "المساعد الصحي وإرشادات الطوارئ",
      subtitle: "بروتوكولات سريرية محددة مسبقاً وتوجيهات تفاعلية بالعربية والإنجليزية.",
      disclaimer: "تحذير طوارئ: هذا المساعد ليس جهة اتصال للإسعاف أو تشخيص الحالات الحرجة. في أي حالة طوارئ داخل مصر، اتصل بالإسعاف المصري (123) أو الرعاية الحرجة (137) فوراً.",
      quickActions: "إجراءات المساعد السريعة",
      qaEmergency: "🚨 طوارئ السكر • الإسعاف المصري (123)",
      qaLastReading: "📊 آخر قراءة مسجلة",
      qaTodayMeals: "🥗 خطة وجبات اليوم",
      qaCallDoctor: "📞 أرقام الطوارئ في مصر (123 / 137 / 105)",
      qaAbout: "ℹ️ عن المنصة",
      qaEducation: "📚 نصائح صحية عامة",
      inputPlaceholder: "اكتب استفسارك الصحي هنا...",
      sendBtn: "إرسال",
      emergencyModalTitle: "بروتوكول السلامة الطارئة لسكر الدم (مصر)",
      selectEmergencyType: "حدد الحالة الطارئة التي تواجهها:",
      lowSugarConcern: "هبوط حاد في سكر الدم (أقل من 70 mg/dL)",
      highSugarConcern: "ارتفاع حاد في سكر الدم (أعلى من 250 mg/dL)",
      emergencyNumberNotice: "أرقام الطوارئ الرسمية في مصر: 123 (الإسعاف المصري) • 137 (الرعاية الحرجة) • 105 (وزارة الصحة)",
      neverSwallowWarning: "تنبيه حاسم: إذا كان المريض مشوشاً، أو في حالة تشنج، أو فاقداً للوعي تماماً، لا تضع أي طعام أو شراب في فمه. اتصل بالإسعاف المصري (123) فوراً."
    },

    // History & Reports
    history: {
      title: "سجل القراءات والتقرير الطبي",
      subtitle: "بحث وتصفية القراءات السابقة وتصدير تقرير مفصل بصيغة PDF للطبيب المعالج.",
      filterTiming: "تصفية حسب التوقيت",
      filterCategory: "تصفية حسب الحالة",
      searchPlaceholder: "بحث في الملاحظات أو التواريخ...",
      allTimings: "كافة التوقيتات",
      allCategories: "كافة الحالات",
      exportPdfBtn: "تصدير تقرير PDF طبي",
      tableHeader: {
        dateTime: "التاريخ والوقت",
        glucose: "قيمة السكر",
        timing: "سياق القياس",
        status: "التصنيف",
        notes: "ملاحظات",
        actions: "إجراءات"
      },
      noResults: "لا توجد قراءات تطابق معايير البحث المحددة.",
      viewDetails: "عرض التفاصيل",
      deleteConfirm: "هل أنت متأكد من رغبتك في حذف هذا السجل؟",
      detailsModalTitle: "تفاصيل القراءة والتحليل الأيضي",
      pdfGenerating: "جاري إنشاء ملف PDF..."
    },

    // Education
    education: {
      title: "التثقيف الصحي والأدلة العلمية",
      subtitle: "مقالات علمية موثقة حول التغذية، والنشاط البدني، وإدارة السكري.",
      searchPlaceholder: "ابحث في المقالات الصحية...",
      allCategories: "كافة الأقسام",
      dailyTipTitle: "نصيحة اليوم الأيضية المبنية على الأدلة",
      readMore: "قراءة المقال",
      author: "مراجعة",
      readTime: "دقائق للقراءة",
      source: "المصدر العلمي",
      backToList: "العودة للمقالات"
    },

    // Profile
    profile: {
      title: "الملف الشخصي وإعدادات الحساب",
      subtitle: "إدارة البيانات الحيوية، واختيار لغة الواجهة، وحماية الخصوصية.",
      personalInfo: "البيانات الحيوية والشخصية",
      saveChanges: "حفظ التعديلات",
      languagePref: "لغة واجهة المستخدم والاتجاه",
      securitySettings: "الأمان وبيانات الدخول",
      changePassword: "تغيير كلمة المرور",
      currentPassword: "كلمة المرور الحالية",
      newPassword: "كلمة المرور الجديدة",
      updatePasswordBtn: "تحديث كلمة المرور",
      privacySection: "الخصوصية وحق حذف البيانات",
      privacyNotice: "وفقاً للضوابط الأكاديمية، تظل بياناتك وسجلاتك الصحية محمية وخاصة بحسابك فقط.",
      deleteAccountBtn: "طلب حذف البيانات والحساب نهائياً",
      deleteWarning: "سيؤدي هذا الإجراء إلى حذف كافة سجلاتك وقراءاتك وتقييماتك بشكل لا يمكن استرجاعه."
    },

    // Admin Dashboard
    admin: {
      title: "لوحة التحكم الإدارية وصحة النظام",
      subtitle: "إدارة المستخدمين، ومقالات التثقيف الصحي، وإعدادات الطوارئ، وفحص الخوادم.",
      stats: {
        totalUsers: "المستخدمون والمرضى المسجلون",
        totalReadings: "إجمالي قراءات السكر المسجلة",
        totalAssessments: "تقييمات الذكاء الاصطناعي المنفذة",
        activeArticles: "المقالات المنشورة في المنصة",
        systemStatus: "حالة خادم الـ API"
      },
      tabs: {
        users: "إدارة المستخدمين",
        articles: "المحتوى والمقالات",
        tips: "النصائح اليومية",
        config: "أرقام الطوارئ المعتمدة",
        health: "تشخيص الخادم ونموذج الـ ML"
      },
      tableUser: {
        name: "الاسم",
        email: "البريد الإلكتروني",
        role: "الدور",
        joined: "تاريخ الانضمام",
        actions: "الإجراءات"
      },
      makeAdmin: "ترقية لمشرف",
      removeAdmin: "إلغاء صلاحية المشرف",
      deleteUser: "حذف المستخدم",
      createNewArticle: "نشر مقال جديد",
      emergencyContactLabel: "رقم مركز الإسعاف والطوارئ المعتمد",
      saveConfig: "حفظ إعدادات النظام",
      apiStatus: "حالة اتصال خادم الـ API",
      mlModelStatus: "ملف نموذج Random Forest المحفوظ: تم تحميل ملف joblib المعتمد",
      fastApiEndpoint: "عنوان خادم FastAPI المستهدف"
    },

    common: {
      loading: "جاري التحميل...",
      saved: "تم الحفظ بنجاح",
      error: "حدث خطأ غير متوقع",
      cancel: "إلغاء",
      delete: "حذف",
      confirm: "تأكيد",
      close: "إغلاق",
      view: "عرض",
      edit: "تعديل",
      mgdl: "ملغ/دسل",
      mmoll: "مليمول/لتر",
      statusHealthy: "يعمل بشكل طبيعي",
      connected: "متصل بالخادم",
      simulated: "وضع المحاكاة المحلي",
      switchLanguage: "English"
    }
  }
};
