const FLAG_CATALOG = {
  urgency_words: {
    title: 'Urgency pressure',
    icon: 'clock',
    simpleTooltip:
      'Scammers create fake countdowns like "within 24 hours" so you panic and click before checking if the message is real.',
  },
  threat_account_or_legal: {
    title: 'Account or legal threat',
    icon: 'shieldAlert',
    simpleTooltip:
      'Warnings about blocked accounts, arrest warrants, or lawsuits are meant to scare you into obeying without thinking.',
  },
  otp_pin_cvv_request: {
    title: 'OTP, PIN, or CVV request',
    icon: 'keyRound',
    simpleTooltip:
      'Banks and support staff never ask for your OTP, ATM PIN, password, or card CVV. Sharing these lets someone steal money or take over your account.',
  },
  prize_lottery_cashback: {
    title: 'Unexpected prize or cashback',
    icon: 'gift',
    simpleTooltip:
      'You cannot win a lottery or prize draw you never entered. Scammers use fake rewards to get your bank details or charge upfront fees.',
  },
  money_or_gift_card_request: {
    title: 'Money or gift card request',
    icon: 'creditCard',
    simpleTooltip:
      'Asking for customs fees, gift cards, or crypto transfers is a classic scam sign because those payments are almost impossible to get back.',
  },
  suspicious_link: {
    title: 'Suspicious link',
    icon: 'link',
    simpleTooltip:
      'This link uses a shortened address, raw numbers, or an unusual ending that hides where the page really takes you.',
  },
  authority_impersonation: {
    title: 'Bank or official impersonation',
    icon: 'building',
    simpleTooltip:
      'The message uses the name of a trusted bank, courier, police unit, or government office. Anyone can type those names, so always verify in the official app.',
  },
  brand_lookalike: {
    title: 'Lookalike brand website',
    icon: 'globe',
    simpleTooltip:
      'This web address mimics a real company by adding extra words or swapping similar-looking letters (like "0" for "o" or "I" for "l") to trick your eyes.',
  },
  redirect_brand_lookalike: {
    title: 'Redirects to fake brand site',
    icon: 'globe',
    simpleTooltip:
      'The link starts at one address and secretly forwards your browser to a fake lookalike website.',
  },
  url_shortener: {
    title: 'Hidden destination link',
    icon: 'link',
    simpleTooltip:
      'Link shorteners like bit.ly hide the real website address until after you click, making it easy to disguise dangerous pages.',
  },
  ip_based_url: {
    title: 'Raw IP address link',
    icon: 'server',
    simpleTooltip:
      'Real companies use named websites (like bank.com), not raw numbers like 192.168.1.1. Numeric links often point to temporary scam servers.',
  },
  excessive_subdomains: {
    title: 'Misleading subdomain chain',
    icon: 'layers',
    simpleTooltip:
      'Scammers put a trusted name at the front of a long address (like login.sbi.evil.com) hoping you ignore the real domain at the end.',
  },
  suspicious_tld: {
    title: 'High-risk domain ending',
    icon: 'globe',
    simpleTooltip:
      'Endings like .xyz, .top, .click, or .support are cheap and frequently used for short-lived scam websites.',
  },
  at_symbol_trick: {
    title: 'Deceptive "@" link trick',
    icon: 'atSign',
    simpleTooltip:
      'In a web link, everything before the "@" symbol is ignored by browsers—so https://sbi.co.in@evil.com actually opens evil.com.',
  },
  hyphen_domain_trick: {
    title: 'Hyphenated spoof domain',
    icon: 'link',
    simpleTooltip:
      'Legitimate banks rarely ask you to log in on hyphenated addresses like "bank-kyc-update.com".',
  },
  punycode_homograph: {
    title: 'Hidden lookalike characters',
    icon: 'alertTriangle',
    simpleTooltip:
      'Addresses starting with "xn--" use foreign lookalike letters to fake a well-known brand name.',
  },
  insecure_http_scheme: {
    title: 'Unencrypted HTTP link',
    icon: 'unlock',
    simpleTooltip:
      'This link uses "http://" instead of "https://", meaning the connection is not encrypted and should never be used for logins or payments.',
  },
  newly_registered_domain: {
    title: 'Brand-new website',
    icon: 'calendar',
    simpleTooltip:
      'This domain was registered less than 30 days ago. Scammers constantly create fresh domains right before launching an attack.',
  },
  young_domain_age: {
    title: 'Recently created website',
    icon: 'calendar',
    simpleTooltip:
      'This website is less than 6 months old, which is worth double-checking before trusting it with money or passwords.',
  },
  invalid_ssl_certificate: {
    title: 'Broken security certificate',
    icon: 'shieldOff',
    simpleTooltip:
      'The site’s security certificate is expired, untrusted, or does not match its name—do not enter personal details here.',
  },
  cross_domain_redirect: {
    title: 'Redirects to another website',
    icon: 'cornerDownRight',
    simpleTooltip:
      'Opening this link sends you to a completely different website than the one shown in the link.',
  },
  excessive_redirects: {
    title: 'Multiple hidden redirects',
    icon: 'cornerDownRight',
    simpleTooltip:
      'Jumping through several pages in a row is often used to hide the final scam page from security checks.',
  },
  unsafe_or_invalid_url: {
    title: 'Unsafe link format',
    icon: 'shieldAlert',
    simpleTooltip:
      'This link uses a dangerous browser command or malformed address rather than a normal website.',
  },
  unsafe_redirect_target: {
    title: 'Unsafe redirect target',
    icon: 'shieldAlert',
    simpleTooltip:
      'This link tries to forward traffic toward an internal or unresolvable network address.',
  },
  display_name_domain_mismatch: {
    title: 'Fake sender display name',
    icon: 'userX',
    simpleTooltip:
      'Anyone can type a trusted bank or company into their display name, even while sending from a free Gmail or unrelated domain.',
  },
  reply_to_mismatch: {
    title: 'Hidden Reply-To address',
    icon: 'mailWarning',
    simpleTooltip:
      'If you hit Reply, your message goes to a completely different address than the one shown as the sender.',
  },
  auth_header_failure: {
    title: 'Failed sender verification',
    icon: 'shieldOff',
    simpleTooltip:
      'Email providers use security checks (SPF, DKIM, DMARC) to verify senders. Failures mean the sender address may have been forged.',
  },
  urgent_subject_line: {
    title: 'Urgent email subject',
    icon: 'clock',
    simpleTooltip:
      'Alarming subject lines try to make you open links or attachments quickly without checking who sent the email.',
  },
  generic_greeting: {
    title: 'Impersonal greeting',
    icon: 'user',
    simpleTooltip:
      'Mass scam emails often start with "Dear Customer" because the sender does not actually know your real name.',
  },
  double_extension_attachment: {
    title: 'Disguised executable file',
    icon: 'paperclip',
    simpleTooltip:
      'Files ending in two extensions like ".pdf.exe" look like safe documents at first glance, but are actually programs that can infect your device.',
  },
  mismatched_link_text: {
    title: 'Disguised link destination',
    icon: 'link',
    simpleTooltip:
      'The text you see says one trusted website, while the hidden click target actually sends you somewhere else.',
  },
  upi_collect_request: {
    title: 'UPI collect (money pull) request',
    icon: 'creditCard',
    simpleTooltip:
      'A UPI "collect" QR pulls money OUT of your bank account when you approve it. Never enter your UPI PIN if you are expecting to receive money.',
  },
  upi_receive_lure: {
    title: 'Fake "receive money" QR trap',
    icon: 'shieldAlert',
    simpleTooltip:
      'You never scan a QR code or enter a UPI PIN to receive a refund, prize, or payment. Scanning this will deduct money from your account.',
  },
  upi_pay_debit_warning: {
    title: 'Outgoing UPI payment QR',
    icon: 'creditCard',
    simpleTooltip:
      'This QR code starts an outgoing payment from your bank account. Double-check the recipient name and amount before entering your PIN.',
  },
  kyc_update_lure: {
    title: 'Urgent KYC update lure',
    icon: 'keyRound',
    simpleTooltip:
      'Scammers claim your KYC, PAN, or Aadhaar expired to trick you into opening fake bank links or sharing OTPs.',
  },
  fake_authority: {
    title: 'Fake police or government caller',
    icon: 'building',
    simpleTooltip:
      'Scammers impersonate CBI, police, TRAI, or customs officers to intimidate you over phone or video calls.',
  },
  threat_of_arrest: {
    title: 'Threat of digital arrest or FIR',
    icon: 'shieldAlert',
    simpleTooltip:
      'Indian police and courts never put anyone under "digital arrest" over WhatsApp or video calls—this is always a scam.',
  },
  stay_on_call_pressure: {
    title: 'Pressure to stay on the call',
    icon: 'clock',
    simpleTooltip:
      'Callers tell you not to hang up or turn off your camera so you stay panicked and cannot verify with family.',
  },
  remote_access_app_request: {
    title: 'Remote screen-sharing request',
    icon: 'server',
    simpleTooltip:
      'Installing AnyDesk or TeamViewer gives a stranger control over your phone screen so they can steal OTPs and banking apps.',
  },
  secrecy_demand: {
    title: 'Secrecy & isolation demand',
    icon: 'userX',
    simpleTooltip:
      'Being told "do not tell anyone" or "stay in a locked room" is a classic tactic to stop friends or family from warning you.',
  },
  community_blocklist_match: {
    title: 'Reported on community blocklist',
    icon: 'shieldAlert',
    simpleTooltip:
      'Multiple users have already reported this website domain as a scam. Do not enter passwords, OTPs, or payment information here.',
  },
}

const HI_FLAG_OVERRIDES = {
  urgency_words: {
    title: 'जल्दबाजी का दबाव',
    simpleTooltip:
      'धोखेबाज़ "24 घंटे में" या "तुरंत" लिखकर घबराहट पैदा करते हैं ताकि आप बिना सोचे लिंक पर क्लिक कर दें।',
  },
  threat_account_or_legal: {
    title: 'खाता बंद या कानूनी धमकी',
    simpleTooltip:
      'खाता बंद होने, गिरफ्तारी या वारंट की धमकी डराकर आपसे पैसे या जानकारी निकलवाने के लिए दी जाती है।',
  },
  kyc_update_lure: {
    title: 'तुरंत KYC अपडेट का झांसा',
    simpleTooltip:
      'बैंक कभी भी SMS लिंक से तुरंत KYC अपडेट करने को नहीं कहते। हमेशा बैंक की आधिकारिक ऐप में जांचें।',
  },
  otp_pin_cvv_request: {
    title: 'OTP, पिन या CVV की मांग',
    simpleTooltip:
      'असली बैंक या पुलिस कभी आपका OTP, ATM पिन, पासवर्ड या CVV नहीं मांगते। इसे साझा करने से पैसे चोरी हो सकते हैं।',
  },
  prize_lottery_cashback: {
    title: 'इनाम, लॉटरी या कैशबैक का लालच',
    simpleTooltip:
      'जिस प्रतियोगिता में आपने हिस्सा नहीं लिया, उसमें इनाम नहीं जीत सकते। यह पैसे ठगने का तरीका है।',
  },
  money_or_gift_card_request: {
    title: 'पैसे, फीस या गिफ्ट कार्ड की मांग',
    simpleTooltip:
      'कस्टम फीस, प्रोसेसिंग शुल्क या गिफ्ट कार्ड मांगना घोटाले का पक्का संकेत है क्योंकि ये पैसे वापस नहीं मिलते।',
  },
  suspicious_link: {
    title: 'संदिग्ध लिंक',
    simpleTooltip:
      'यह लिंक छोटा किया गया है या अजीब वेबसाइट अंत (.xyz/.top) इस्तेमाल कर रहा है जो असली साइट छिपाता है।',
  },
  authority_impersonation: {
    title: 'बैंक या सरकारी अधिकारी का नाटक',
    simpleTooltip:
      'कोई भी संदेश में SBI, पुलिस या कूरियर का नाम लिख सकता है। हमेशा आधिकारिक ऐप या वेबसाइट से पुष्टि करें।',
  },
  brand_lookalike: {
    title: 'मिलती-जुलती नकली वेबसाइट',
    simpleTooltip:
      'यह वेबसाइट असली कंपनी जैसा नाम दिखाकर (अक्षर बदलकर या हाइफ़न जोड़कर) आपकी आंख को धोखा देती है।',
  },
  upi_collect_request: {
    title: 'UPI कलेक्ट (पैसे काटने) का अनुरोध',
    simpleTooltip:
      'UPI "collect" अनुरोध को स्वीकार करने और पिन डालने पर आपके खाते से पैसे कटते हैं, आते नहीं।',
  },
  upi_receive_lure: {
    title: 'पैसे पाने का नकली QR जाल',
    simpleTooltip:
      'पैसे या रिफंड पाने के लिए कभी भी QR कोड स्कैन नहीं करना पड़ता और न ही UPI पिन डालना होता है।',
  },
  upi_pay_debit_warning: {
    title: 'पैसे भेजने वाला UPI QR',
    simpleTooltip:
      'यह QR कोड आपके खाते से पैसे भेजने के लिए है। पिन डालने से पहले नाम और राशि ध्यान से देखें।',
  },
  fake_authority: {
    title: 'नकली पुलिस / CBI / सरकारी कॉल',
    simpleTooltip:
      'ठग CBI, पुलिस, TRAI या कस्टम अधिकारी बनकर आपको डराने की कोशिश कर रहे हैं।',
  },
  threat_of_arrest: {
    title: 'डिजिटल अरेस्ट या गिरफ्तारी की धमकी',
    simpleTooltip:
      'भारतीय पुलिस या अदालत कभी भी WhatsApp या वीडियो कॉल पर "डिजिटल अरेस्ट" नहीं करती—यह पक्का घोटाला है।',
  },
  stay_on_call_pressure: {
    title: 'कॉल न काटने का दबाव',
    simpleTooltip:
      'कॉलर आपको फोन न रखने या कैमरा चालू रखने का दबाव डालते हैं ताकि आप किसी से सलाह न ले सकें।',
  },
  remote_access_app_request: {
    title: 'AnyDesk / स्क्रीन शेयरिंग की मांग',
    simpleTooltip:
      'AnyDesk या TeamViewer डालने से सामने वाला आपके फोन की स्क्रीन देख और चला सकता है तथा बैंक OTP चुरा सकता है।',
  },
  secrecy_demand: {
    title: 'गोपनीय रखने की मांग',
    simpleTooltip:
      '"किसी को मत बताना" कहना ठगों की चाल है ताकि परिवार या दोस्त आपको समय पर सावधान न कर सकें।',
  },
  community_blocklist_match: {
    title: 'कम्युनिटी ब्लॉकलिस्ट में रिपोर्टेड डोमेन',
    simpleTooltip:
      'अन्य उपयोगकर्ताओं ने इस वेबसाइट डोमेन को घोटाले के रूप में रिपोर्ट किया है। यहां कभी पासवर्ड, ओटीपी या बैंक जानकारी न डालें।',
  },
}

const DEFAULT_META = {
  title: 'Suspicious pattern',
  icon: 'alertTriangle',
  simpleTooltip:
    'This part of the content matches common patterns used in phishing or social-engineering scams.',
}

const DEFAULT_META_HI = {
  title: 'संदिग्ध पैटर्न',
  simpleTooltip:
    'इस सामग्री का यह हिस्सा आम फ़िशिंग और ऑनलाइन धोखाधड़ी के तरीकों से मेल खाता है।',
}

export function getFlagMetadata(flagName, lang = 'en') {
  const base = FLAG_CATALOG[flagName] || DEFAULT_META
  if (lang !== 'hi') return base
  const hi = HI_FLAG_OVERRIDES[flagName]
  if (hi) {
    return { ...base, ...hi }
  }
  return {
    ...base,
    title: FLAG_CATALOG[flagName] ? base.title : DEFAULT_META_HI.title,
    simpleTooltip: DEFAULT_META_HI.simpleTooltip,
  }
}

const SEVERITY_RANK = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
}

function addCandidateSpan(spans, text, needle, meta) {
  if (!needle || needle.length < 2) return
  const lowerText = text.toLowerCase()
  const lowerNeedle = needle.toLowerCase().trim()
  if (!lowerNeedle) return

  let index = 0
  while (index < lowerText.length) {
    const found = lowerText.indexOf(lowerNeedle, index)
    if (found === -1) break
    spans.push({
      start: found,
      end: found + lowerNeedle.length,
      severity: meta.severity || 'medium',
      title: meta.title,
      tooltip: meta.tooltip,
    })
    index = found + lowerNeedle.length
  }
}

function addUrlPartSpans(spans, text) {
  // Highlight scheme http://
  const httpRe = /http:\/\//gi
  let m
  while ((m = httpRe.exec(text)) !== null) {
    spans.push({
      start: m.index,
      end: m.index + m[0].length,
      severity: 'medium',
      title: 'Unencrypted HTTP',
      tooltip: FLAG_CATALOG.insecure_http_scheme.simpleTooltip,
    })
  }

  // Highlight @ authority trick inside URLs
  const atTrickRe = /https?:\/\/([^\s/@]+@)/gi
  while ((m = atTrickRe.exec(text)) !== null) {
    const prefixStart = m.index + (m[0].indexOf('://') + 3)
    spans.push({
      start: prefixStart,
      end: prefixStart + m[1].length,
      severity: 'high',
      title: '"@" link disguise',
      tooltip: FLAG_CATALOG.at_symbol_trick.simpleTooltip,
    })
  }

  // Highlight high-risk TLDs in URLs/domains
  const tldRe = /(?:[a-z0-9-]+\.)+(xyz|top|click|support|tk|ml|ga|cf|gq|cfd|icu|buzz|work|vip|loan|win|live|online|site|shop)\b/gi
  while ((m = tldRe.exec(text)) !== null) {
    const tldText = `.${m[1]}`
    const tldStart = m.index + m[0].length - tldText.length
    spans.push({
      start: tldStart,
      end: tldStart + tldText.length,
      severity: 'high',
      title: `High-risk ${tldText} ending`,
      tooltip: FLAG_CATALOG.suspicious_tld.simpleTooltip,
    })
  }
}

function extractIndividualPhrases(matchedText) {
  if (!matchedText) return []
  // Handle "visible -> href" or "From: x | Reply-To: y" or comma-joined phrases
  if (matchedText.includes(' -> ')) {
    return matchedText.split(' -> ').map((s) => s.trim()).filter(Boolean)
  }
  if (matchedText.includes(' | ')) {
    return matchedText.split(' | ').map((s) => s.replace(/^(From|Reply-To):\s*/i, '').trim()).filter(Boolean)
  }
  if (matchedText.includes('; ')) {
    return matchedText.split('; ').map((s) => s.trim()).filter(Boolean)
  }
  if (matchedText.includes(', ')) {
    return matchedText.split(', ').map((s) => s.trim()).filter(Boolean)
  }
  return [matchedText.trim()]
}

export function buildHighlightSpans(originalText, result) {
  if (!originalText || !result) return []

  const candidateSpans = []

  // 1. Add specific URL part spans (scheme, @ trick, suspicious TLD) first so granular parts stand out
  addUrlPartSpans(candidateSpans, originalText)

  // 2. Add rule-engine matched text phrases
  const ruleFlags = result.rule_engine?.triggered_flags || []
  for (const flag of ruleFlags) {
    const meta = getFlagMetadata(flag.name)
    const phrases = extractIndividualPhrases(flag.matched_text)
    for (const phrase of phrases) {
      // Skip synthetic status descriptions like "5 days old" or "3 redirect hops"
      if (/^\d+\s+(days old|redirect hops)$/i.test(phrase)) continue
      addCandidateSpan(candidateSpans, originalText, phrase, {
        severity: flag.severity || 'medium',
        title: meta.title,
        tooltip: meta.simpleTooltip,
      })
    }
  }

  // 3. Add AI quoted red_flags snippets
  const aiFlags = result.red_flags || []
  for (const item of aiFlags) {
    addCandidateSpan(candidateSpans, originalText, item.snippet, {
      severity: result.risk_level === 'Dangerous' ? 'high' : 'medium',
      title: 'Flagged excerpt',
      tooltip: item.reason,
    })
  }

  if (candidateSpans.length === 0) return []

  // Sort by start position, then higher severity, then shorter/more-specific spans for URL parts or longer for text
  candidateSpans.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start
    const sevDiff = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0)
    if (sevDiff !== 0) return sevDiff
    return (a.end - a.start) - (b.end - b.start)
  })

  // Resolve overlaps cleanly without dropping inner high-severity URL parts
  const resolved = []
  for (const span of candidateSpans) {
    const last = resolved[resolved.length - 1]
    if (!last || span.start >= last.end) {
      resolved.push(span)
    } else if (
      span.start >= last.start &&
      span.end <= last.end &&
      (SEVERITY_RANK[span.severity] || 0) > (SEVERITY_RANK[last.severity] || 0)
    ) {
      // Replace broader lower-severity span with more severe specific span
      resolved[resolved.length - 1] = span
    }
  }

  return resolved
}
