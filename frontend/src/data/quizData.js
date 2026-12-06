export const SCAM_OF_THE_WEEK = {
  en: {
    badge: 'Scam of the Week',
    title: 'Digital Arrest & Fake CBI Video Calls',
    summary:
      'Callers pose as CBI, Cyber Crime, or TRAI officers on WhatsApp video calls, claiming your Aadhaar or parcel is linked to money laundering—and pressure you to stay on camera without telling your family.',
    sampleQuote:
      '"You are under digital arrest for an illegal FedEx parcel. Keep your camera on, do not tell anyone at home, and transfer ₹50,000 for verification."',
    signs: [
      'Real police or courts never conduct arrests or hearings over WhatsApp video calls',
      'Demands strict secrecy from family members and isolates you in a room',
      'Asks for money transfers to an "RBI verification" or escrow account',
    ],
    cta: 'Test a suspicious message',
  },
  hi: {
    badge: 'सप्ताह का प्रमुख घोटाला',
    title: 'डिजिटल अरेस्ट और फर्जी CBI वीडियो कॉल',
    summary:
      'ठग WhatsApp वीडियो कॉल पर CBI, साइबर पुलिस या TRAI अधिकारी बनकर दावा करते हैं कि आपका आधार या पार्सल मनी लॉन्ड्रिंग में फंसा है, और परिवार को बताए बिना कैमरे के सामने बैठे रहने का दबाव डालते हैं।',
    sampleQuote:
      '"आप डिजिटल अरेस्ट में हैं। कैमरा चालू रखें, घर में किसी को न बताएं और जांच के लिए ₹50,000 ट्रांसफर करें।"',
    signs: [
      'असली पुलिस या अदालत कभी भी WhatsApp वीडियो कॉल पर गिरफ्तारी या सुनवाई नहीं करती',
      'परिवार से बात छिपाने और कमरे में अकेले रहने का दबाव डाला जाता है',
      'केस खत्म करने या "जांच" के नाम पर पैसे ट्रांसफर करने को कहा जाता है',
    ],
    cta: 'संदिग्ध संदेश जांचें',
  },
}

export const ILLUSTRATED_TIPS = [
  {
    id: 'url-check',
    visual: 'urlBar',
    en: {
      title: 'Read the domain before the slash',
      body: 'Real banks never use extra hyphens or .xyz/.top endings like sbi-kyc-update.xyz.',
    },
    hi: {
      title: 'लिंक का असली नाम ध्यान से पढ़ें',
      body: 'असली बैंक कभी sbi-kyc-update.xyz जैसे हाइफ़न या .xyz/.top वाले लिंक नहीं भेजते।',
    },
  },
  {
    id: 'qr-direction',
    visual: 'qrDirection',
    en: {
      title: 'QR codes only send money out',
      body: 'You never scan a QR code or enter your UPI PIN to receive a refund or prize.',
    },
    hi: {
      title: 'QR कोड से पैसे केवल कटते हैं',
      body: 'पैसे, रिफंड या इनाम पाने के लिए कभी भी QR स्कैन या UPI पिन नहीं डालना होता।',
    },
  },
  {
    id: 'otp-shield',
    visual: 'otpGuard',
    en: {
      title: 'Never share OTP, PIN, or CVV',
      body: 'Bank staff, couriers, and police never ask for your 6-digit OTP or ATM PIN.',
    },
    hi: {
      title: 'OTP, पिन या CVV कभी न बताएं',
      body: 'कोई भी असली बैंक कर्मचारी, कूरियर या पुलिस आपका OTP या पिन नहीं मांगता।',
    },
  },
  {
    id: 'pause-verify',
    visual: 'callVerify',
    en: {
      title: 'Hang up and check the official app',
      body: 'When threatened with account blocks or power cuts, open the official app yourself.',
    },
    hi: {
      title: 'रुकें और आधिकारिक ऐप में जांचें',
      body: 'खाता बंद या बिजली कटने की धमकी मिले तो लिंक के बजाय आधिकारिक ऐप खोलें।',
    },
  },
]

export const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    answer: 'scam',
    channel: 'SMS',
    sender: '+91 98200 11223',
    message:
      'SBI: Your YONO account will be blocked in 2 hours. Update your KYC immediately at https://sbi-yono-kyc.xyz',
    enExplanation:
      'Scam — Threatens an urgent 2-hour block and links to an unofficial ".xyz" lookalike domain instead of sbi.co.in.',
    hiExplanation:
      'घोटाला — 2 घंटे में खाता बंद करने की धमकी और असली sbi.co.in के बजाय नकली ".xyz" लिंक दिया गया है।',
  },
  {
    id: 'q2',
    answer: 'safe',
    channel: 'SMS',
    sender: 'HDFCBK',
    message:
      'HDFC Bank: Rs. 1,240.00 spent on Credit Card XX4821 at BigBasket on 06-Dec. Avl Limit: Rs. 64,200. Not you? Call 1800 202 6161.',
    enExplanation:
      'Safe — Standard transaction alert with no clickable phishing links, no OTP request, and an official toll-free number.',
    hiExplanation:
      'सुरक्षित — यह सामान्य लेन-देन अलर्ट है जिसमें कोई संदिग्ध लिंक या OTP मांग नहीं है और आधिकारिक टोल-फ्री नंबर दिया गया है।',
  },
  {
    id: 'q3',
    answer: 'scam',
    channel: 'WhatsApp',
    sender: 'OLX Buyer',
    message:
      'I have transferred ₹12,000 for your sofa via UPI QR. Open the collect notification and enter your UPI PIN to receive the money.',
    enExplanation:
      'Scam — Approving a UPI collect request and entering your UPI PIN always debits money from your account, never credits it.',
    hiExplanation:
      'घोटाला — UPI कलेक्ट अनुरोध स्वीकार करके पिन डालने से आपके खाते से पैसे कटते हैं, आते नहीं।',
  },
  {
    id: 'q4',
    answer: 'safe',
    channel: 'SMS',
    sender: 'IRCTCi',
    message:
      '482910 is your OTP for logging into IRCTC. Valid for 10 mins. Do not share this code with anyone, including IRCTC staff.',
    enExplanation:
      'Safe — Genuine login OTP alert that explicitly reminds you not to share the code and contains no external links.',
    hiExplanation:
      'सुरक्षित — यह असली लॉगिन OTP संदेश है जो स्वयं कोड साझा न करने की चेतावनी देता है और इसमें कोई लिंक नहीं है।',
  },
  {
    id: 'q5',
    answer: 'scam',
    channel: 'SMS',
    sender: '+91 98765 01234',
    message:
      'BSES Power Alert: Your electricity connection will be disconnected tonight at 9:30 PM due to unpaid bill. Call officer 9876501234 immediately.',
    enExplanation:
      'Scam — Uses tonight’s disconnection panic and asks you to call a personal 10-digit mobile number to trick you into screen-sharing.',
    hiExplanation:
      'घोटाला — आज रात बिजली कटने का डर दिखाकर निजी 10 अंकों के मोबाइल नंबर पर कॉल करने को कहा जा रहा है।',
  },
  {
    id: 'q6',
    answer: 'scam',
    channel: 'SMS',
    sender: 'INDPOST',
    message:
      'India Post: Parcel #IND94058 held at customs due to incomplete address. Pay ₹25 redelivery fee within 24h: http://indiapost-parcel-fee.top',
    enExplanation:
      'Scam — Uses an unencrypted http:// lookalike ".top" domain and a tiny ₹25 fee lure to steal your full debit/credit card details.',
    hiExplanation:
      'घोटाला — असली indiapost.gov.in के बजाय नकली ".top" लिंक देकर ₹25 के बहाने कार्ड विवरण चुराने की कोशिश है।',
  },
  {
    id: 'q7',
    answer: 'safe',
    channel: 'SMS',
    sender: 'BLUDRT',
    message:
      'BlueDart: Your shipment AWB 4092817412 from Amazon has been dispatched and will arrive tomorrow. Track inside the Amazon app.',
    enExplanation:
      'Safe — Informational delivery update that directs you to check inside the official Amazon app instead of clicking a shady URL.',
    hiExplanation:
      'सुरक्षित — यह सामान्य डिलीवरी सूचना है जो किसी बाहरी लिंक के बजाय आधिकारिक Amazon ऐप में ट्रैक करने को कहती है।',
  },
  {
    id: 'q8',
    answer: 'scam',
    channel: 'WhatsApp',
    sender: 'Cyber Officer',
    message:
      'Mumbai Cyber Cell: An illegal parcel was sent using your Aadhaar. Stay on this video call under digital arrest—do not tell your family.',
    enExplanation:
      'Scam — Police never conduct "digital arrests" on WhatsApp video calls or forbid you from talking to family members.',
    hiExplanation:
      'घोटाला — पुलिस कभी भी WhatsApp वीडियो कॉल पर "डिजिटल अरेस्ट" नहीं करती और न ही परिवार को बताने से रोकती है।',
  },
  {
    id: 'q9',
    answer: 'scam',
    channel: 'Telegram',
    sender: 'HR Priya',
    message:
      'Part-time WFH Job: Earn ₹3,500 daily liking YouTube videos. Deposit ₹1,000 registration fee on Telegram to activate your payout wallet.',
    enExplanation:
      'Scam — Legitimate employers never ask you to pay a registration fee or deposit money before receiving salary.',
    hiExplanation:
      'घोटाला — कोई भी असली नौकरी सैलरी देने से पहले रजिस्ट्रेशन फीस या डिपॉज़िट नहीं मांगती।',
  },
  {
    id: 'q10',
    answer: 'safe',
    channel: 'Email',
    sender: 'statements@icicibank.com',
    message:
      'ICICI Bank: Your monthly credit card statement for November is ready. View it inside the official iMobile Pay app using your login PIN.',
    enExplanation:
      'Safe — Comes from the official icicibank.com domain and asks you to open the iMobile Pay app directly without sharing any PIN.',
    hiExplanation:
      'सुरक्षित — आधिकारिक icicibank.com डोमेन से आया है और किसी लिंक पर पिन मांगने के बजाय आधिकारिक ऐप खोलने को कहता है।',
  },
]

export const QUIZ_BADGES = [
  {
    id: 'first_check',
    threshold: 1,
    mode: 'answered',
    enTitle: 'First Check',
    hiTitle: 'पहली जांच',
    enDesc: 'Completed your first scam check question',
    hiDesc: 'पहला प्रश्न हल किया',
  },
  {
    id: 'link_detective',
    threshold: 5,
    mode: 'score',
    enTitle: 'Link Detective',
    hiTitle: 'लिंक जासूस',
    enDesc: 'Scored 5 or more correct answers',
    hiDesc: '5 या अधिक सही उत्तर दिए',
  },
  {
    id: 'scam_spotter',
    threshold: 8,
    mode: 'score',
    enTitle: 'Scam Spotter',
    hiTitle: 'घोटाला विशेषज्ञ',
    enDesc: 'Scored 8 or more correct answers',
    hiDesc: '8 या अधिक सही उत्तर दिए',
  },
  {
    id: 'empower_everyone',
    threshold: 10,
    mode: 'answered',
    enTitle: 'Empower Everyone',
    hiTitle: 'सबको सशक्त बनाएं',
    enDesc: 'Finished all 10 scenarios—share what you learned with family',
    hiDesc: 'सभी 10 सवाल पूरे किए—परिवार को भी जागरूक करें',
  },
]
