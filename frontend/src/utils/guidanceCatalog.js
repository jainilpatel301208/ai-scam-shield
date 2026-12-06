const GUIDANCE_BY_SCAM_TYPE = {
  phishing: {
    donts: [
      'Do not click any links or download attachments from the message',
      'Do not share OTPs, ATM PINs, card CVVs, or account passwords',
      'Do not reply to confirm your phone number, email, or account status',
    ],
    dos: [
      'Verify the alert directly inside the official mobile app or website',
      'Block the sender number or email address and mark it as spam/phishing',
      'Change your password immediately if you already clicked or entered details',
    ],
    safeAlternative:
      'Open your bank, courier, or service provider’s official app from your phone home screen (or type the trusted website address yourself) to check notifications safely.',
  },
  'KYC fraud': {
    donts: [
      'Do not click KYC update links or share OTP, PAN, or Aadhaar numbers',
      'Do not install screen-sharing or remote support apps like AnyDesk or TeamViewer',
      'Do not panic over 24-hour account suspension warnings',
    ],
    dos: [
      'Verify your KYC status directly inside your official bank or wallet app',
      'Block the sender and report the number to your bank’s official helpline',
      'Visit your nearest official branch if you are unsure whether KYC is pending',
    ],
    safeAlternative:
      'Check your KYC status only inside your bank or payment app’s Profile / Settings menu—banks never require instant KYC completion through random SMS links.',
  },
  'fraudulent website': {
    donts: [
      'Do not enter login credentials, UPI PINs, or payment card details on this site',
      'Do not click "Allow notifications" or download files from the page',
      'Do not trust the padlock icon alone—scam sites also use HTTPS',
    ],
    dos: [
      'Close the browser tab immediately and verify via the official app or website',
      'Block or report the sender who sent you the link',
      'If you entered card or login details, freeze your card and reset your password',
    ],
    safeAlternative:
      'Open a fresh browser tab and navigate using a saved bookmark or type the official company domain directly—never through a link in an unexpected message.',
  },
  'fake offer': {
    donts: [
      'Do not click claim links or pay small "shipping" or "processing" fees',
      'Do not share OTPs, UPI PINs, or card details to unlock a discount or gift',
      'Do not forward promotional scam links to contacts to "unlock" rewards',
    ],
    dos: [
      'Verify any promotion directly inside the brand’s official app or website',
      'Block the sender and report the ad or message on the platform where you saw it',
      'Check your bank statements if you already entered payment information',
    ],
    safeAlternative:
      'Check genuine discounts and coupons strictly inside the official shopping or payment app’s Offers / Rewards tab.',
  },
  lottery: {
    donts: [
      'Do not click prize links or pay tax, customs, or release fees to claim winnings',
      'Do not share OTPs, bank account numbers, or ID scans with prize callers',
      'Do not buy gift cards or send cryptocurrency as "verification"',
    ],
    dos: [
      'Verify whether you actually entered any official contest on the brand’s real website',
      'Block the sender number and delete the message thread',
      'Warn family members—lottery scams frequently target relatives with the same script',
    ],
    safeAlternative:
      'Legitimate contests never ask winners to pay upfront fees or share OTPs. Check official results only on verified company announcements.',
  },
  'job scam': {
    donts: [
      'Do not click unverified onboarding links or pay registration/training fees',
      'Do not share OTPs, bank login details, or sensitive identity documents over chat',
      'Do not complete "prepaid task" deposits promising multiplied returns',
    ],
    dos: [
      'Verify job openings directly on the company’s official careers website',
      'Block the recruiter handle or number if they ask for upfront payments',
      'Save screenshots of the chat and payment details if you already sent money',
    ],
    safeAlternative:
      'Apply only through the employer’s official careers portal or verified hiring platforms, and verify recruiter emails match the company’s real domain.',
  },
  'social engineering': {
    donts: [
      'Do not click rushed links or comply with threats of arrest, fines, or account blocks',
      'Do not share OTPs, PINs, CVVs, or remote access to your phone or computer',
      'Do not transfer money to "safe accounts" or buy gift cards under pressure',
    ],
    dos: [
      'Hang up or stop replying, then verify through the official app, website, or printed helpline',
      'Block the sender and verify independently with a trusted family member or official office',
      'Report impersonation attempts immediately if money or personal data is at risk',
    ],
    safeAlternative:
      'Pause for five minutes and call the organization or relative back using a saved contact or official number on the back of your bank card.',
  },
  safe: {
    donts: [
      'Do not share OTPs, PINs, or passwords even when a message looks routine',
      'Do not click unexpected links if you can open the official app directly',
    ],
    dos: [
      'Verify important account updates inside the official app or website when unsure',
      'Block and report the sender if follow-up messages pressure you for money or codes',
    ],
    safeAlternative:
      'Even for low-risk messages, opening the official app directly instead of tapping message links is the safest everyday habit.',
  },
}

const GUIDANCE_HI_BY_SCAM_TYPE = {
  phishing: {
    donts: [
      'संदेश में दिए किसी भी लिंक पर क्लिक न करें और न ही अटैचमेंट डाउनलोड करें',
      'ओटीपी, एटीएम पिन, कार्ड CVV या पासवर्ड किसी के साथ साझा न करें',
      'अपना फ़ोन नंबर या खाते की पुष्टि करने के लिए जवाब न दें',
    ],
    dos: [
      'आधिकारिक मोबाइल ऐप या वेबसाइट पर जाकर सीधे जांच करें',
      'भेजने वाले को ब्लॉक करें और संदेश को स्पैम/फ़िशिंग के रूप में रिपोर्ट करें',
      'यदि आपने विवरण भर दिया है तो तुरंत पासवर्ड बदलें और बैंक को सूचित करें',
    ],
    safeAlternative:
      'फ़ोन की होम स्क्रीन से अपने बैंक या सेवा प्रदाता की आधिकारिक ऐप खोलें (या वेबसाइट का पता स्वयं टाइप करें) और वहीं सूचनाएं देखें।',
  },
  'KYC fraud': {
    donts: [
      'KYC अपडेट लिंक पर क्लिक न करें और न ही ओटीपी, पैन या आधार नंबर साझा करें',
      'AnyDesk या TeamViewer जैसी स्क्रीन-शेयरिंग ऐप इंस्टॉल न करें',
      '24 घंटे में खाता बंद होने की धमकी से घबराकर जल्दबाजी न करें',
    ],
    dos: [
      'अपने बैंक या वॉलेट की आधिकारिक ऐप में जाकर ही KYC स्थिति जांचें',
      'भेजने वाले को ब्लॉक करें और बैंक के आधिकारिक हेल्पलाइन पर रिपोर्ट करें',
      'संदेह होने पर अपनी नज़दीकी बैंक शाखा में जाकर पुष्टि करें',
    ],
    safeAlternative:
      'केवल अपने बैंक ऐप के Profile / Settings अनुभाग में जाकर KYC स्थिति देखें—बैंक कभी SMS लिंक से तुरंत KYC पूरा करने को नहीं कहते।',
  },
  'fraudulent website': {
    donts: [
      'इस वेबसाइट पर लॉगिन पासवर्ड, UPI पिन या कार्ड विवरण न डालें',
      '"Allow notifications" पर क्लिक न करें और न ही कोई फ़ाइल डाउनलोड करें',
      'सिर्फ़ ताले (HTTPS) के निशान पर भरोसा न करें—नकली साइटें भी HTTPS उपयोग करती हैं',
    ],
    dos: [
      'ब्राउज़र टैब तुरंत बंद करें और आधिकारिक ऐप या वेबसाइट से जांचें',
      'जिसने यह लिंक भेजा है उसे ब्लॉक और रिपोर्ट करें',
      'यदि कार्ड या पासवर्ड डाल दिया है तो कार्ड तुरंत फ्रीज़ करें और पासवर्ड बदलें',
    ],
    safeAlternative:
      'नया ब्राउज़र टैब खोलकर कंपनी की आधिकारिक वेबसाइट का पता स्वयं टाइप करें—अनजान संदेश के लिंक से कभी लॉगिन न करें।',
  },
  'fake offer': {
    donts: [
      'क्लेम लिंक पर क्लिक न करें और न ही कोई "शिपिंग" या "प्रोसेसिंग" शुल्क दें',
      'छूट या गिफ्ट पाने के लिए ओटीपी, UPI पिन या कार्ड विवरण न दें',
      'इनाम अनलॉक करने के नाम पर संदेश को अपने संपर्कों को आगे न भेजें',
    ],
    dos: [
      'कंपनी की आधिकारिक ऐप या वेबसाइट में जाकर सीधे ऑफर की जांच करें',
      'भेजने वाले को ब्लॉक करें और विज्ञापन या संदेश को रिपोर्ट करें',
      'यदि भुगतान विवरण दे चुके हैं तो तुरंत अपने बैंक स्टेटमेंट की जांच करें',
    ],
    safeAlternative:
      'असली छूट और कूपन केवल शॉपिंग या पेमेंट ऐप के आधिकारिक Offers / Rewards सेक्शन में ही देखें।',
  },
  lottery: {
    donts: [
      'इनाम क्लेम लिंक पर क्लिक न करें और न ही टैक्स, कस्टम या रिलीज फीस दें',
      'ओटीपी, बैंक खाता संख्या या पहचान पत्र की फ़ोटो न भेजें',
      'सत्यापन के नाम पर गिफ्ट कार्ड या क्रिप्टो भुगतान न करें',
    ],
    dos: [
      'कंपनी की आधिकारिक वेबसाइट पर जांचें कि क्या आपने किसी प्रतियोगिता में भाग लिया था',
      'भेजने वाले को ब्लॉक करें और संदेश हटा दें',
      'परिवार के सदस्यों को भी सावधान करें—लॉटरी घोटाले अक्सर एक ही तरीके से भेजे जाते हैं',
    ],
    safeAlternative:
      'असली प्रतियोगिताएं कभी विजेताओं से अग्रिम शुल्क या ओटीपी नहीं मांगतीं। हमेशा आधिकारिक घोषणा की जांच करें।',
  },
  'job scam': {
    donts: [
      'रजिस्ट्रेशन, ट्रेनिंग या किट के नाम पर कोई शुल्क न दें',
      'चैट पर ओटीपी, बैंक लॉगिन या संवेदनशील दस्तावेज़ साझा न करें',
      'दोगुने रिटर्न वाले किसी "प्रीपेड टास्क" में पैसे जमा न करें',
    ],
    dos: [
      'कंपनी की आधिकारिक करियर वेबसाइट पर जाकर नौकरी की पुष्टि करें',
      'यदि कोई अग्रिम पैसे मांगे तो रिक्रूटर को तुरंत ब्लॉक करें',
      'पैसे भेज दिए हों तो चैट और भुगतान के स्क्रीनशॉट सुरक्षित रखें',
    ],
    safeAlternative:
      'केवल कंपनी के आधिकारिक करियर पोर्टल से आवेदन करें और जांचें कि ईमेल कंपनी के असली डोमेन से आया है।',
  },
  'social engineering': {
    donts: [
      'गिरफ्तारी, जुर्माने या खाता बंद होने की धमकी पर जल्दबाजी में लिंक न खोलें',
      'ओटीपी, पिन, CVV या अपने फ़ोन/कंप्यूटर का रिमोट एक्सेस न दें',
      '"सुरक्षित खाते" में पैसे ट्रांसफर न करें और न ही गिफ्ट कार्ड खरीदें',
    ],
    dos: [
      'कॉल या चैट तुरंत बंद करें और आधिकारिक ऐप या कार्ड के पीछे दिए नंबर से जांचें',
      'भेजने वाले को ब्लॉक करें और परिवार के किसी सदस्य से स्वतंत्र रूप से बात करें',
      'पैसे या डेटा जोखिम में हों तो तुरंत 1930 या cybercrime.gov.in पर रिपोर्ट करें',
    ],
    safeAlternative:
      'पाँच मिनट रुकें और अपने बैंक कार्ड के पीछे छपे आधिकारिक नंबर या सहेजे गए संपर्क पर कॉल करके पुष्टि करें।',
  },
  safe: {
    donts: [
      'संदेश सामान्य लगने पर भी कभी ओटीपी, पिन या पासवर्ड साझा न करें',
      'यदि आप सीधे आधिकारिक ऐप खोल सकते हैं तो अनजान लिंक पर क्लिक न करें',
    ],
    dos: [
      'संदेह होने पर आधिकारिक ऐप या वेबसाइट में जाकर खाते की सूचना जांचें',
      'यदि बाद में पैसे या कोड की मांग हो तो भेजने वाले को तुरंत ब्लॉक करें',
    ],
    safeAlternative:
      'सामान्य संदेशों में भी, लिंक पर क्लिक करने के बजाय सीधे आधिकारिक ऐप खोलना सबसे सुरक्षित आदत है।',
  },
}

export function getTailoredGuidance(result, lang = 'en') {
  const scamType = result?.scam_type || 'phishing'
  const catalog = lang === 'hi' ? GUIDANCE_HI_BY_SCAM_TYPE : GUIDANCE_BY_SCAM_TYPE
  const base = catalog[scamType] || catalog.phishing

  const mergedDos = [...base.dos]
  for (const action of result?.recommended_actions || []) {
    const lower = action.toLowerCase()
    const duplicate = mergedDos.some(
      (existing) =>
        existing.toLowerCase() === lower ||
        (lower.includes('official') && existing.toLowerCase().includes('official')) ||
        (lower.includes('block') && existing.toLowerCase().includes('block')) ||
        (lower.includes('आधिकारिक') && existing.toLowerCase().includes('आधिकारिक')) ||
        (lower.includes('ब्लॉक') && existing.toLowerCase().includes('ब्लॉक')),
    )
    if (!duplicate && mergedDos.length < 5) {
      mergedDos.push(action)
    }
  }

  return {
    donts: base.donts,
    dos: mergedDos,
    safeAlternative: base.safeAlternative,
  }
}

export function buildFamilyWarningText(result, lang = 'en', recipientName = '') {
  const score = result?.final_risk_score ?? 0
  const riskLevel = result?.risk_level || 'Suspicious'
  const cleanName = recipientName.trim()
  const domainOrUrl =
    result?.details?.hostname ||
    result?.details?.url ||
    result?.details?.community_report?.domain ||
    ''

  if (lang === 'hi') {
    const greeting = cleanName ? `नमस्ते ${cleanName},\n` : ''
    const scamLabel =
      result?.scam_type && result.scam_type !== 'safe' ? result.scam_type : 'संदिग्ध संदेश'
    const topReasons = (result?.red_flags || [])
      .slice(0, 2)
      .map((item) => `- ${item.reason}`)
      .join('\n')

    return [
      `${greeting}सावधान — मैंने AI Scam Shield से एक संभावित ${scamLabel} की जांच की है (स्तर: ${riskLevel}, जोखिम स्कोर: ${score}/100)।`,
      domainOrUrl ? `संदिग्ध डोमेन/लिंक: ${domainOrUrl}` : '',
      result?.explanation ? `\nसारांश: ${result.explanation}` : '',
      topReasons ? `\nमुख्य चेतावनी संकेत:\n${topReasons}` : '',
      '\nकृपया ध्यान रखें:',
      '• अनजान लिंक पर क्लिक न करें और न ही कोई ऐप/अटैचमेंट खोलें।',
      '• किसी के साथ ओटीपी, पिन, CVV या पासवर्ड साझा न करें।',
      '• हमेशा आधिकारिक ऐप या वेबसाइट पर जाकर स्वयं जांचें।',
      '• धोखाधड़ी होने पर 1930 पर कॉल करें या https://cybercrime.gov.in पर रिपोर्ट करें।',
    ]
      .filter(Boolean)
      .join('\n')
  }

  const greeting = cleanName ? `Hi ${cleanName},\n` : ''
  const scamLabel =
    result?.scam_type && result.scam_type !== 'safe' ? result.scam_type : 'suspicious message'
  const topReasons = (result?.red_flags || [])
    .slice(0, 2)
    .map((item) => `- ${item.reason}`)
    .join('\n')

  return [
    `${greeting}Heads up — I scanned a potential ${scamLabel} using AI Scam Shield (${riskLevel}, Risk score: ${score}/100).`,
    domainOrUrl ? `Flagged domain/link: ${domainOrUrl}` : '',
    result?.explanation ? `\nSummary: ${result.explanation}` : '',
    topReasons ? `\nWatch out for these red flags:\n${topReasons}` : '',
    '\nPlease remember:',
    '• Do not click unknown links or download attachments.',
    '• Never share OTPs, PINs, CVVs, or passwords with anyone.',
    '• Always check directly inside the official app or website.',
    '• If targeted or money is lost, call 1930 or report at https://cybercrime.gov.in.',
  ]
    .filter(Boolean)
    .join('\n')
}
