// The Dr. Talk tag library, transcribed from the spec ("Internal tag
// library", groups 1 to 20): 457 distinct tags, some in more than one group.
// Only administrators see the group headings. Each list is written as in
// the spec and split on ", ".

export type TagGroupSeed = { key: string; name: string; tags: string };

export const tagGroupSeed: readonly TagGroupSeed[] = [
  {
    key: "01-diseases-conditions",
    name: "Diseases & Conditions",
    tags:
      "Diabetes, Hypertension, Migraine, Hypothyroidism, Hyperthyroidism, Obesity, PCOS, Infertility, Vitiligo, Psoriasis, Eczema, Arthritis, Gout, Sciatica, Chronic Kidney Disease, Kidney Stones, Fatty Liver, Liver Cirrhosis, Asthma, Anaemia, Anxiety, Depression, Insomnia, Piles, Fistula, Constipation, Acidity, IBS, Cancer, Neurological Disorders",
  },
  {
    key: "02-ayurvedic-disease-terminology",
    name: "Ayurvedic Disease Terminology",
    tags:
      "Prameha, Madhumeha, Amlapitta, Grahani, Arsha, Bhagandara, Pandu, Kamala, Kushtha, Shvitra, Twacha Vikara, Sandhivata, Amavata, Vatarakta, Gridhrasi, Ardhavabhedaka, Shiroroga, Mutrakrichra, Ashmari, Yakrit Vikara, Sthaulya, Jwara, Kasa, Shwasa",
  },
  {
    key: "03-symptoms-clinical-findings",
    name: "Symptoms & Clinical Findings",
    tags:
      "Headache, Fever, Fatigue, Weakness, Joint Pain, Back Pain, Abdominal Pain, Nausea, Vomiting, Swelling, Breathlessness, Loss of Appetite, Hair Fall, Itching, Sleeplessness, Weight Gain, Weight Loss, Frequent Urination, Burning Sensation, Menstrual Irregularities",
  },
  {
    key: "04-organs-body-systems",
    name: "Organs & Body Systems",
    tags:
      "Kidney, Liver, Heart, Brain, Skin, Hair, Eyes, Ear, Nose, Throat, Lungs, Thyroid, Pancreas, Stomach, Intestine, Gallbladder, Uterus, Prostate, Bones & Joints, Nervous System, Digestive System, Respiratory System, Reproductive System, Immune System",
  },
  {
    key: "05-medical-specialities",
    name: "Medical Specialities",
    tags:
      "Kayachikitsa, Kaumarbhritya, Shalya Tantra, Shalakya Tantra, Prasuti Tantra, Stri Roga, Panchakarma, Dravyaguna, Rasa Shastra, Bhaishajya Kalpana, Roga Nidana, Swasthavritta, Agada Tantra, Rasayana, Vajikarana, Paediatrics, Geriatrics, Dermatology, Nephrology, Cardiology, Neurology, Gastroenterology, Endocrinology, Oncology, Psychology, Physiotherapy",
  },
  {
    key: "06-ayurvedic-principles-concepts",
    name: "Ayurvedic Principles & Concepts",
    tags:
      "Vata, Pitta, Kapha, Tridosha, Prakriti, Vikriti, Agni, Ama, Dhatu, Mala, Srotas, Ojas, Bala, Koshtha, Satmya, Nidana, Purvarupa, Rupa, Upashaya, Samprapti, Shatkriyakala, Nadi Pariksha, Ashtavidha Pariksha, Dashavidha Pariksha, Shodhana, Shamana, Anupana, Aushadha Sevana Kala",
  },
  {
    key: "07-herbs-medicinal-plants",
    name: "Herbs & Medicinal Plants",
    tags:
      "Ashwagandha, Haritaki, Amalaki, Bibhitaki, Guduchi, Neem, Tulsi, Brahmi, Shatavari, Punarnava, Gokshura, Varuna, Arjuna, Kalmegh, Kutki, Bhringraj, Yashtimadhu, Manjistha, Nirgundi, Shigru, Pippali, Haridra, Shunthi, Medicinal Plant Identification, Herbal Cultivation, Raw Drug Quality, Adulteration",
  },
  {
    key: "08-medicines-formulations",
    name: "Medicines & Formulations",
    tags:
      "Classical Medicines, Patent Medicines, Single Herb, Polyherbal Formulations, Churna, Vati, Gutika, Bhasma, Pishti, Rasaushadhi, Asava, Arishta, Avaleha, Ghrita, Taila, Kwatha, Guggulu, Triphala Churna, Chandraprabha Vati, Avipattikar Churna, Chyawanprash, Medicine Preparation, Dosage, Drug Interactions, Contraindications, Adverse Effects, Pharmacovigilance, Quality Control",
  },
  {
    key: "09-panchakarma-therapeutic-procedures",
    name: "Panchakarma & Therapeutic Procedures",
    tags:
      "Vamana, Virechana, Basti, Nasya, Raktamokshana, Shirodhara, Abhyanga, Swedana, Snehapana, Udvartana, Pinda Sweda, Kati Basti, Janu Basti, Greeva Basti, Akshi Tarpana, Agnikarma, Ksharasutra, Jalaukavacharana, Cupping Therapy, Mud Therapy, Hydrotherapy, Acupuncture, Acupressure, Procedure, Precautions, Complications, Post-Therapy Care",
  },
  {
    key: "10-diet-nutrition-lifestyle",
    name: "Diet, Nutrition & Lifestyle",
    tags:
      "Pathya, Apathya, Ahara, Viruddha Ahara, Dinacharya, Ritucharya, Sadvritta, Therapeutic Diet, Disease-Specific Diet, Meal Planning, Protein, Carbohydrates, Vitamins, Minerals, Nutritional Deficiency, Fasting, Millets, Hydration, Sleep, Exercise, Stress Management, Weight Management, Preventive Healthcare, Healthy Ageing",
  },
  {
    key: "11-yoga-naturopathy",
    name: "Yoga & Naturopathy",
    tags:
      "Asana, Pranayama, Meditation, Yoga Nidra, Shatkarma, Surya Namaskar, Mudra, Bandha, Therapeutic Yoga, Prenatal Yoga, Yoga Philosophy, Natural Healing, Sun Therapy, Chromotherapy, Massage Therapy, Lifestyle Intervention, Mindfulness",
  },
  {
    key: "12-investigations-diagnostic-methods",
    name: "Investigations & Diagnostic Methods",
    tags:
      "Clinical Examination, History Taking, Differential Diagnosis, Physical Examination, Laboratory Investigations, CBC, Haemoglobin, Blood Sugar, HbA1c, Lipid Profile, KFT, LFT, Creatinine, Urea, eGFR, TSH, Vitamin D, Vitamin B12, Urine Examination, Ultrasound, X-Ray, MRI, CT Scan, ECG, Biopsy, Report Interpretation",
  },
  {
    key: "13-books-literature",
    name: "Books & Literature",
    tags:
      "Charaka Samhita, Sushruta Samhita, Ashtanga Hridaya, Ashtanga Sangraha, Madhava Nidana, Sharangadhara Samhita, Bhavaprakasha, Bhaishajya Ratnavali, Kashyapa Samhita, Yoga Ratnakara, Patanjali Yoga Sutra, Hatha Yoga Pradipika, Harrison's Principles of Internal Medicine, Davidson's Principles and Practice of Medicine, Gray's Anatomy, Robbins & Cotran Pathologic Basis of Disease, Guyton and Hall Textbook of Medical Physiology, Essentials of Medical Pharmacology, Medical Textbooks, Classical Literature, Shloka Interpretation, Book Review, Manuscripts, Medical Journals",
  },
  {
    key: "14-research-scientific-evidence",
    name: "Research & Scientific Evidence",
    tags:
      "Clinical Research, Clinical Trials, Case Reports, Case Series, Observational Studies, Systematic Review, Meta-Analysis, Research Methodology, Biostatistics, Evidence-Based Practice, Research Publication, Research Ethics, Clinical Guidelines, Treatment Protocols, SOPs, Scientific Validation, Drug Safety, Research Innovation",
  },
  {
    key: "15-clinical-practice-case-management",
    name: "Clinical Practice & Case Management",
    tags:
      "Case Presentation, Clinical Findings, Clinical Observation, Diagnosis, Treatment Planning, Medicine Selection, Prescription, Treatment Duration, Patient Counselling, Follow-up, Treatment Outcomes, Challenging Cases, Complications, Recurrence, Long-Term Management, Emergency Care, Referral, Patient Safety, Clinical Experience, Second Opinion, Clinical Decision-Making",
  },
  {
    key: "16-education-career",
    name: "Education & Career",
    tags:
      "BAMS, BUMS, BHMS, BNYS, BSMS, MBBS, MD, MS, PhD, Internship, Postgraduation, AIAPGET, Examination Preparation, Clinical Training, Career Guidance, Higher Education, Teaching Methods, Practical Learning, CME, Workshops, Seminars, Conferences, Fellowships, Scholarships",
  },
  {
    key: "17-practice-hospital-management",
    name: "Practice & Hospital Management",
    tags:
      "Clinic Setup, Hospital Setup, Panchakarma Centre Setup, OPD Management, IPD Management, Day Care Management, Patient Management, Patient Communication, Staff Management, Pharmacy Management, Inventory Management, Hospital Administration, Medical Documentation, Medical Ethics, Professional Conduct, NABH, TPA, Health Insurance, Healthcare Technology, Digital Healthcare, Teleconsultation, Practice Development, Healthcare Entrepreneurship",
  },
  {
    key: "18-government-organisations-policies",
    name: "Government, Organisations & Policies",
    tags:
      "Ministry of AYUSH, CCRAS, CCRYN, CCRUM, CCRH, CCRS, NCISM, NCH, ICMR, WHO, AIIA, NIA, CGHS, National Health Mission, Government Notifications, Healthcare Policies, AYUSH Regulations, Medical Registration, Government Schemes, Public Health, International AYUSH, Professional Associations",
  },
  {
    key: "19-professional-general-subjects",
    name: "Professional & General Subjects",
    tags:
      "Professional Challenges, Doctor–Patient Relationship, Professional Development, Peer Learning, Clinical Experiences, Career Experiences, Mentorship, Leadership, Healthcare Innovation, Rural Healthcare, Community Healthcare, Medical Awareness, Professional Wellbeing, Work-Life Balance, Healthcare Collaboration, Future of AYUSH, Integrative Healthcare",
  },
  {
    key: "20-other-systems-of-medicine",
    name: "Other Systems of Medicine",
    tags:
      "Unani, Homoeopathy, Siddha, Sowa-Rigpa, Allopathy, Physiotherapy, Psychology, Dentistry, Nursing, Allied Healthcare",
  },
];
