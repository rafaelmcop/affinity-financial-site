import {validMediaBytes} from './public-media.js';
const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function missingApplicationDocuments(all,documents=[]){
 const files=[...(Array.isArray(all.attachments)?all.attachments:[]).filter(file=>{const match=String(file.data||'').match(/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=]{16,})$/);if(!match)return false;try{const bytes=Uint8Array.from(atob(match[2].slice(0,128)),c=>c.charCodeAt(0));return match[1]==='application/pdf'?new TextDecoder().decode(bytes.slice(0,5))==='%PDF-':validMediaBytes(match[1],bytes);}catch{return false;}}),...documents.filter(d=>Number(d.size)>0&&d.stored===true)];
 const missing=[];if(!files.some(f=>/passaporte|passport/.test(norm(f.category))))missing.push('foto do passaporte');if(norm(all.driverHasLicense)==='sim'&&!files.some(f=>/driver|carteira.*motor|habilitacao/.test(norm(f.category))))missing.push("foto da Driver's License");return missing;
}
export function applicationCompletionMissing(all,documents=[]){
 const required = { clientName: "nome completo", clientEmail: "e-mail", clientPhone: "telefone", birthDate: "data de nascimento", address: "endere\xE7o", city: "cidade", state: "estado", zipCode: "ZIP Code", birthCountry: "pa\xEDs de nascimento", gender: "sexo", maritalStatus: "estado civil", ssn: "SSN/ITIN", passportNumber: "passaporte", driverHasLicense: "informa\xE7\xE3o sobre Driver's License", height: "altura", weight: "peso", employer: "empresa", industry: "\xE1rea profissional", occupation: "ocupa\xE7\xE3o", employmentLength: "tempo de trabalho", personalWeeklyIncome: "renda pessoal semanal", personalWeeklyExpenses: "despesas pessoais semanais", weeklyIncome: "renda familiar semanal", weeklyFixedExpenses: "despesas familiares semanais", householdSize: "quantidade de pessoas na resid\xEAncia", bankName: "banco", routingNumber: "routing number", accountNumber: "account number", seenDoctor: "consulta m\xE9dica", tobacco: "hist\xF3rico de fumo", hasMedicalCondition: "informa\xE7\xE3o sobre doen\xE7a ou diagn\xF3stico", usesMedication: "informa\xE7\xE3o sobre medicamentos", fatherLiving: "situa\xE7\xE3o do pai", motherLiving: "situa\xE7\xE3o da m\xE3e", productInterest: "produto", coverageRequested: "cobertura", premiumBudget: "premium", existingInsurance: "seguro existente" };
      const missing = Object.entries(required).filter(([key2]) => all[key2] === null || all[key2] === void 0 || String(all[key2]).trim() === "").map(([, label]) => label);
      if (String(all.bornInUSA || "") === "Sim" && !String(all.birthState || "").trim()) missing.push("estado onde nasceu");
      if (String(all.driverHasLicense || "").toLowerCase() === "sim" && (!String(all.driverLicenseNumber || "").trim() || !String(all.driverLicenseState || "").trim())) missing.push("n\xFAmero e estado da Driver's License");
      if (String(all.hasMedicalCondition || "").toLowerCase() === "sim" && !String(all.medicalDetails || "").trim()) missing.push("qual doen\xE7a ou diagn\xF3stico");
      if (String(all.usesMedication || "").toLowerCase() === "sim" && !String(all.medications || "").trim()) missing.push("quais medicamentos e dosagens");
      if (String(all.seenDoctor || "").toLowerCase() === "sim" && (!String(all.lastDoctorVisit || "").trim() || !String(all.physicianName || "").trim())) missing.push("m\xEAs da consulta e m\xE9dico ou hospital");
      for (const parent of ["father", "mother"]) {
        const living = String(all[`${parent}Living`] || "").toLowerCase();
        if (living === "sim" && !String(all[`${parent}Age`] ?? "").trim()) missing.push(`idade atual ${parent === "father" ? "do pai" : "da m\xE3e"}`);
        if (living === "n\xE3o" && (!String(all[`${parent}DeathAge`] ?? "").trim() || !String(all[`${parent}DeathReason`] ?? "").trim())) missing.push(`idade e motivo do falecimento ${parent === "father" ? "do pai" : "da m\xE3e"}`);
      }
      if (!Array.isArray(all.beneficiaries) || !all.beneficiaries.length || all.beneficiaries.some((b) => !b.name || !b.relationship || !b.birthDate || String(b.percentage ?? "").trim() === "")) missing.push("benefici\xE1rio completo");
      else if (Math.abs(all.beneficiaries.reduce((sum, b) => sum + Number(b.percentage || 0), 0) - 100) > 1e-3) missing.push("percentuais dos benefici\xE1rios devem somar exatamente 100%");
      if (all.clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(all.clientEmail))) missing.push("e-mail válido");

 return [...new Set([...missing,...missingApplicationDocuments(all,documents)])];
}
