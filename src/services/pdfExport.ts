import jsPDF from 'jspdf';
import { Reading, User } from '../types';

function buildGlucoseReportDoc(
  user: User,
  readings: Reading[],
  _language: 'en' | 'ar' = 'en'
): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let y = margin;

  // Header banner
  doc.setFillColor(13, 148, 136); // Teal-600 #0d9488
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('INTELLIGENT DIABETES DETECTION & LIFESTYLE ASSISTANT', margin, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Longitudinal Blood Glucose Monitoring & Metabolic Analysis Report', margin, 19);
  doc.text(`Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, pageWidth - margin, 19, { align: 'right' });

  y = 35;

  // Patient Demographics Box
  doc.setFillColor(248, 250, 252); // Slate-50
  doc.setDrawColor(226, 232, 240); // Slate-200
  doc.roundedRect(margin, y, pageWidth - (margin * 2), 24, 2, 2, 'FD');

  doc.setTextColor(30, 41, 59); // Slate-800
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Patient & Biometric Profile:', margin + 4, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const safeWeight = Number(user.weight) > 0 ? Number(user.weight) : 0;
  const safeHeight = Number(user.height) > 0 ? Number(user.height) : 0;
  const bmi = safeWeight > 0 && safeHeight > 0
    ? (safeWeight / Math.pow(safeHeight / 100, 2)).toFixed(1)
    : 'N/A';
  doc.text(`Name: ${user.name || 'Patient'}`, margin + 4, y + 13);
  doc.text(`Email: ${user.email || 'N/A'}`, margin + 4, y + 19);

  doc.text(`Age: ${user.age || 'N/A'} yrs`, margin + 70, y + 13);
  doc.text(`Height: ${safeHeight || 'N/A'} cm | Weight: ${safeWeight || 'N/A'} kg`, margin + 70, y + 19);

  doc.text(`BMI: ${bmi === 'N/A' ? 'N/A' : `${bmi} kg/m²`}`, margin + 130, y + 13);
  doc.text(`Family History: ${user.familyHistory ? 'Positive' : 'None reported'}`, margin + 130, y + 19);

  y += 32;

  // Statistical Summary Bar
  const totalLogs = readings.length;
  const values = readings.map(r => r.glucoseValue);
  const avg = totalLogs > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / totalLogs) : 0;
  const min = totalLogs > 0 ? Math.min(...values) : 0;
  const max = totalLogs > 0 ? Math.max(...values) : 0;
  const normalCount = readings.filter(r => r.interpretation.category === 'normal').length;
  const inRangePct = totalLogs > 0 ? Math.round((normalCount / totalLogs) * 100) : 0;

  doc.setFillColor(240, 253, 250); // Teal-50
  doc.setDrawColor(204, 251, 241);
  doc.roundedRect(margin, y, pageWidth - (margin * 2), 16, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setTextColor(15, 118, 110);
  doc.text(`Total Records: ${totalLogs}`, margin + 6, y + 7);
  doc.text(`Average Glucose: ${avg} mg/dL`, margin + 48, y + 7);
  doc.text(`Min / Max Range: ${min} - ${max} mg/dL`, margin + 100, y + 7);
  doc.text(`In Normal Target: ${inRangePct}%`, margin + 145, y + 7);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Clinical Reference: Fasting target: 70–99 mg/dL | Post-prandial (<2 hrs): <140 mg/dL', margin + 6, y + 12.5);

  y += 22;

  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, pageWidth - (margin * 2), 7, 'F');
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Date & Time', margin + 3, y + 5);
  doc.text('Glucose (mg/dL)', margin + 35, y + 5);
  doc.text('Timing Context', margin + 65, y + 5);
  doc.text('Classification', margin + 100, y + 5);
  doc.text('Clinical Notes / Context', margin + 135, y + 5);

  y += 8;

  // Table Rows (up to available page height)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);

  for (let i = 0; i < readings.length; i++) {
    if (y > pageHeight - 30) {
      doc.addPage();
      y = margin;
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, pageWidth - (margin * 2), 7, 'F');
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Date & Time', margin + 3, y + 5);
      doc.text('Glucose (mg/dL)', margin + 35, y + 5);
      doc.text('Timing Context', margin + 65, y + 5);
      doc.text('Classification', margin + 100, y + 5);
      doc.text('Clinical Notes / Context', margin + 135, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      y += 8;
    }

    const r = readings[i];
    const dateStr = new Date(r.recordedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    const timingText = r.measurementTiming.replace('_', ' ').toUpperCase();
    const statusText = r.interpretation.category.toUpperCase();
    const notesText = (r.notes || 'Routine check').substring(0, 32);

    if (i % 2 === 1) {
      doc.setFillColor(250, 250, 250);
      doc.rect(margin, y - 1, pageWidth - (margin * 2), 6, 'F');
    }

    if (r.interpretation.category === 'hypoglycemia' || r.interpretation.category === 'critical_high') {
      doc.setTextColor(185, 28, 28);
    } else if (r.interpretation.category === 'elevated') {
      doc.setTextColor(180, 83, 9);
    } else {
      doc.setTextColor(15, 118, 110);
    }

    doc.text(dateStr, margin + 3, y + 3.5);
    doc.text(`${r.glucoseValue} mg/dL (${(r.glucoseValue / 18.018).toFixed(1)} mmol/L)`, margin + 35, y + 3.5);
    doc.text(timingText, margin + 65, y + 3.5);
    doc.text(statusText, margin + 100, y + 3.5);

    doc.setTextColor(71, 85, 105);
    doc.text(notesText, margin + 135, y + 3.5);

    y += 6;
  }

  // Footer Disclaimer (on bottom of last page)
  const footerY = pageHeight - 16;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'IMPORTANT MEDICAL DISCLAIMER: This log report is automatically generated for academic demonstration and personal self-tracking.',
    margin,
    footerY + 4
  );
  doc.text(
    'It does not constitute a clinical diagnosis, medical endorsement, or treatment prescription. Always consult a licensed physician.',
    margin,
    footerY + 7.5
  );
  doc.text(`Confidential Medical Information • Patient ID: ${user.id} • Page ${doc.getNumberOfPages()}`, pageWidth - margin, footerY + 11, { align: 'right' });

  const safeUserSlug = String(user.name || 'Patient').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Patient';
  const filename = `Glucose_Report_${safeUserSlug}_${new Date().toISOString().slice(0, 10)}.pdf`;
  return { doc, filename };
}

export function generateGlucoseReportPDF(
  user: User,
  readings: Reading[],
  language: 'en' | 'ar' = 'en'
): void {
  const { doc, filename } = buildGlucoseReportDoc(user, readings, language);
  doc.save(filename);
}

export function generateGlucoseReportPDFBase64(
  user: User,
  readings: Reading[],
  language: 'en' | 'ar' = 'en'
): { filename: string; contentBase64: string; contentType: string } {
  const { doc, filename } = buildGlucoseReportDoc(user, readings, language);
  const dataUri = doc.output('datauristring');
  const contentBase64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return {
    filename,
    contentBase64,
    contentType: 'application/pdf'
  };
}
