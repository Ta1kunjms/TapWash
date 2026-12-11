import type { SupportedLanguage } from "@/types/domain";

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = ["en", "ar", "hi", "ur", "bn", "tl", "ceb", "fa", "ne", "si"];

/** Languages with real translations. Others fall back to English text for now. */
export const TRANSLATED_LANGUAGES: SupportedLanguage[] = ["en", "tl", "ceb"];

export function normalizeLocale(value: string | null | undefined): SupportedLanguage {
  if (!value) return "en";
  const normalized = value.toLowerCase().trim();
  if (SUPPORTED_LANGUAGES.includes(normalized as SupportedLanguage)) {
    return normalized as SupportedLanguage;
  }
  return "en";
}

export type AuthDictionary = {
  headingSignIn: string;
  headingSignUp: string;
  headingForgotPassword: string;
  signInSubheading: string;
  signUpSubheading: string;
  forgotSubheading: string;
  signInCta: string;
  signUpCta: string;
  forgotCta: string;
};

export type CustomerDictionary = {
  navigation: {
    home: string;
    favorites: string;
    requests: string;
    settings: string;
    explore?: string;
  };
  home: {
    specialOffersTitle: string;
    seeAllVouchers: string;
    featuredLaundromatsTitle: string;
    serviceMapTitle: string;
    noVerifiedShopsYet: string;
    noFavoriteShopsYet: string;
    setLocationLabel: string;
    phoneRequiredTitle: string;
    phoneRequiredBody: string;
    updateProfileCta: string;
  };
  settings: {
    editProfile: string;
    paymentMethod: string;
    language: string;
    helpCenter: string;
    logout: string;
    readyToLeave: string;
    leavingDescription: string;
    staySignedIn: string;
    confirmSignOut: string;
    notSet: string;
    myProfile: string;
    saveProfile: string;
    passwordSecurity: string;
    updatePassword: string;
    profileSaved: string;
    passwordSaved: string;
    addPaymentPreference: string;
    cashOnDelivery: string;
    card: string;
    displayLabelPlaceholder: string;
    maskedReferencePlaceholder: string;
    setDefaultCheckout: string;
    savePreference: string;
    noSavedPreferences: string;
    noLabel: string;
    noReference: string;
    defaultBadge: string;
    setDefault: string;
    remove: string;
    paymentPreferenceSaved: string;
    paymentFootnote: string;
    languageSaved: string;
    supportTicketSubmitted: string;
    contactSupport: string;
    contactSupportBody: string;
    shortSubjectPlaceholder: string;
    describeIssuePlaceholder: string;
    submitTicket: string;
    mySupportTickets: string;
    noTickets: string;
    supportNotePrefix: string;
  };
  requests: {
    searchPlaceholder: string;
    active: string;
    completed: string;
    cancelled: string;
    bookingConfirmed: string;
    emptyStateBody: string;
    bookLaundry: string;
    laundryShopFallback: string;
    refPrefix: string;
    justBooked: string;
    pickupPrefix: string;
    totalPrefix: string;
    paymentPrefix: string;
    trackLaundry: string;
  };
  shop: {
    goBack: string;
    share: string;
    shareCopied: string;
    shareFailed: string;
    verified: string;
    trustedByCustomers: string;
    startingFrom: string;
    capacitySuffix: string;
    turnaround24h: string;
    premiumCare: string;
    transparentPricing: string;
    vettedTeam: string;
    about: string;
    aboutFallback: string;
    jumpTo: string;
    services: string;
    noServices: string;
    optionGroupsLabel: string;
    careOptions: string;
    popularAddons: string;
    modernMachines: string;
    gentleChemicals: string;
    pickupDeliveryReady: string;
    recentReviews: string;
    recentReviewsEmpty: string;
    faq: string;
    faqTurnaroundQ: string;
    faqTurnaroundA: string;
    faqDelicatesQ: string;
    faqDelicatesA: string;
    faqPaymentQ: string;
    faqPaymentA: string;
    showBucket: string;
  };
};

const AUTH_DICTIONARY: Record<SupportedLanguage, AuthDictionary> = {
  en: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  ar: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  hi: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  ur: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  bn: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  tl: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  ceb: {
    headingSignIn: "Maayong pagbalik!",
    headingSignUp: "Paghimo og account",
    headingForgotPassword: "I-reset ang password",
    signInSubheading: "Mag-sign in aron magpadayon sa TapWash.",
    signUpSubheading: "Apil sa TapWash ug sugdi karon.",
    forgotSubheading: "Ibutang ang imong email ug padad-an ka namo og reset link.",
    signInCta: "Mag-sign In",
    signUpCta: "Paghimo og Account",
    forgotCta: "Ipadala ang Reset Link",
  },
  fa: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  ne: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
  si: {
    headingSignIn: "Welcome back!",
    headingSignUp: "Create account",
    headingForgotPassword: "Reset password",
    signInSubheading: "Sign in to continue to TapWash.",
    signUpSubheading: "Join TapWash and get started today.",
    forgotSubheading: "Enter your email and we will send a reset link.",
    signInCta: "Sign In",
    signUpCta: "Create Account",
    forgotCta: "Send Reset Link",
  },
};

const CUSTOMER_EN: CustomerDictionary = {
  navigation: {
    home: "Home",
    favorites: "Saved",
    requests: "Orders",
    settings: "Account",
    explore: "Explore",
  },
  home: {
    specialOffersTitle: "Special Offers",
    seeAllVouchers: "See all vouchers",
    featuredLaundromatsTitle: "Featured Laundromats",
    serviceMapTitle: "Service Map",
    noVerifiedShopsYet: "No verified shops yet.",
    noFavoriteShopsYet: "No favorite laundromats yet.",
    setLocationLabel: "Set location",
    phoneRequiredTitle: "Add your contact number before checkout",
    phoneRequiredBody: "You can browse shops now, but placing an order requires a valid phone number.",
    updateProfileCta: "Update Profile",
  },
  settings: {
    editProfile: "Edit Profile",
    paymentMethod: "Payment Method",
    language: "Language",
    helpCenter: "Help Center",
    logout: "Logout",
    readyToLeave: "Ready to leave?",
    leavingDescription: "You're about to sign out of TapWash.",
    staySignedIn: "Stay Signed In",
    confirmSignOut: "Yes, Sign Out",
    notSet: "Not set",
    myProfile: "My Profile",
    saveProfile: "Save Profile",
    passwordSecurity: "Password & Security",
    updatePassword: "Update Password",
    profileSaved: "Profile updated successfully.",
    passwordSaved: "Password updated successfully.",
    addPaymentPreference: "Add Payment Preference",
    cashOnDelivery: "Cash on Delivery",
    card: "Card",
    displayLabelPlaceholder: "Display label (e.g., Personal GCash)",
    maskedReferencePlaceholder: "Masked reference (e.g., +63-9***-**** or **** 1234)",
    setDefaultCheckout: "Set as default for checkout",
    savePreference: "Save Preference",
    noSavedPreferences: "No saved payment preferences yet. Add one above to prefill checkout.",
    noLabel: "No label",
    noReference: "No reference",
    defaultBadge: "Default",
    setDefault: "Set Default",
    remove: "Remove",
    paymentPreferenceSaved: "Payment preference updated.",
    paymentFootnote: "We save payment preference metadata only for faster checkout selection. TapWash does not store full card numbers or CVV.",
    languageSaved: "Language preference saved.",
    supportTicketSubmitted: "Support ticket submitted.",
    contactSupport: "Contact Support",
    contactSupportBody: "Submit your concern and our team will follow up from your support queue.",
    shortSubjectPlaceholder: "Short subject",
    describeIssuePlaceholder: "Describe your issue",
    submitTicket: "Submit Ticket",
    mySupportTickets: "My Support Tickets",
    noTickets: "No tickets yet. Your submitted tickets will appear here.",
    supportNotePrefix: "Support note:",
  },
  requests: {
    searchPlaceholder: "Search your orders…",
    active: "Active",
    completed: "Completed",
    cancelled: "Cancelled",
    bookingConfirmed: "Booking confirmed. You can now track live updates here.",
    emptyStateBody: "Your past and pending requests will appear here once booked.",
    bookLaundry: "Book a wash",
    laundryShopFallback: "Laundry Shop",
    refPrefix: "Ref:",
    justBooked: "Just booked",
    pickupPrefix: "Pickup:",
    totalPrefix: "Total:",
    paymentPrefix: "Payment:",
    trackLaundry: "Track Laundry",
  },
  shop: {
    goBack: "Go back",
    share: "Share",
    shareCopied: "Shop link copied to clipboard.",
    shareFailed: "Could not share this shop right now.",
    verified: "Verified",
    trustedByCustomers: "Trusted by recent customers",
    startingFrom: "Starting from",
    capacitySuffix: "kg capacity",
    turnaround24h: "24 hr turnaround",
    premiumCare: "Premium care",
    transparentPricing: "Transparent pricing",
    vettedTeam: "Vetted team",
    about: "About",
    aboutFallback:
      "A trusted laundromat offering reliable wash-dry-fold, express laundry, dry cleaning, and stain treatment. Known for modern equipment, fast turnaround, and excellent service.",
    jumpTo: "Jump to",
    services: "Services",
    noServices: "No services available yet.",
    optionGroupsLabel: "option groups",
    careOptions: "Care Options",
    popularAddons: "Popular Add-ons",
    modernMachines: "Modern machines",
    gentleChemicals: "Gentle chemicals",
    pickupDeliveryReady: "Pickup and delivery ready",
    recentReviews: "Recent Reviews",
    recentReviewsEmpty: "No recent reviews yet. Be the first customer to share feedback.",
    faq: "FAQ",
    faqTurnaroundQ: "How fast can my laundry be completed?",
    faqTurnaroundA: "Most standard orders are completed within 24 hours depending on load volume and time slot availability.",
    faqDelicatesQ: "Can I include delicate garments?",
    faqDelicatesA: "Yes. Delicates can be handled with gentle-cycle or add-on care options from the menu.",
    faqPaymentQ: "What payment methods are accepted?",
    faqPaymentA: "You can choose your preferred payment option during checkout before confirming your booking.",
    showBucket: "Show Bucket",
  },
};

const CUSTOMER_TL: CustomerDictionary = {
  ...CUSTOMER_EN,
  navigation: {
    home: "Home",
    favorites: "Naka-save",
    requests: "Mga Order",
    settings: "Account",
    explore: "Hanapin",
  },
  home: {
    ...CUSTOMER_EN.home,
    specialOffersTitle: "Mga Special Offer",
    seeAllVouchers: "Tingnan lahat ng voucher",
    featuredLaundromatsTitle: "Mga Tampok na Laundromat",
    serviceMapTitle: "Mapa ng Serbisyo",
    noVerifiedShopsYet: "Wala pang verified na shop.",
    noFavoriteShopsYet: "Wala ka pang paboritong laundromat.",
    phoneRequiredTitle: "Ilagay ang contact number bago mag-checkout",
    phoneRequiredBody: "Pwede kang mag-browse ngayon, pero kailangan ng valid na phone number bago umorder.",
    updateProfileCta: "I-update ang Profile",
  },
  settings: {
    ...CUSTOMER_EN.settings,
    editProfile: "I-edit ang Profile",
    paymentMethod: "Paraan ng Bayad",
    language: "Wika",
    helpCenter: "Help Center",
    logout: "Mag-logout",
    readyToLeave: "Aalis ka na ba?",
    leavingDescription: "Magso-sign out ka na sa TapWash.",
    staySignedIn: "Manatiling Naka-sign In",
    confirmSignOut: "Oo, Mag-sign Out",
    myProfile: "Aking Profile",
    saveProfile: "I-save ang Profile",
    updatePassword: "I-update ang Password",
    profileSaved: "Matagumpay na na-update ang profile.",
    passwordSaved: "Matagumpay na na-update ang password.",
    addPaymentPreference: "Magdagdag ng Payment Preference",
    savePreference: "I-save ang Preference",
    setDefaultCheckout: "Gawing default sa checkout",
    paymentPreferenceSaved: "Na-update ang payment preference.",
    languageSaved: "Na-save ang language preference.",
    supportTicketSubmitted: "Naipasa ang support ticket.",
    contactSupport: "Makipag-ugnayan sa Support",
    submitTicket: "I-submit ang Ticket",
    mySupportTickets: "Aking Support Tickets",
  },
  requests: {
    ...CUSTOMER_EN.requests,
    searchPlaceholder: "Hanapin ang mga request...",
    active: "Aktibo",
    completed: "Kumpleto",
    cancelled: "Kinansela",
    bookingConfirmed: "Nakumpirma ang booking. Dito mo na masusubaybayan ang live updates.",
    emptyStateBody: "Lalabas dito ang iyong mga nakaraan at kasalukuyang request kapag nakapag-book ka na.",
    bookLaundry: "Mag-book ng Laundry",
    justBooked: "Kaka-book lang",
    pickupPrefix: "Pickup:",
    totalPrefix: "Kabuuan:",
    paymentPrefix: "Bayad:",
    trackLaundry: "I-track ang Laundry",
  },
  shop: {
    ...CUSTOMER_EN.shop,
    goBack: "Bumalik",
    share: "I-share",
    shareCopied: "Nakopya ang link ng shop.",
    shareFailed: "Hindi maibahagi ang shop sa ngayon.",
    verified: "Verified",
    trustedByCustomers: "Pinagkakatiwalaan ng mga kamakailang customer",
    startingFrom: "Mula sa",
    capacitySuffix: "kg kapasidad",
    turnaround24h: "24 oras na turnaround",
    premiumCare: "Premium care",
    transparentPricing: "Malinaw na presyo",
    vettedTeam: "Suring team",
    about: "Tungkol",
    jumpTo: "Pumunta sa",
    services: "Mga Serbisyo",
    noServices: "Wala pang available na serbisyo.",
    optionGroupsLabel: "option groups",
    careOptions: "Mga Care Option",
    popularAddons: "Mga Sikat na Add-on",
    modernMachines: "Makabagong makina",
    gentleChemicals: "Banayad na kemikal",
    pickupDeliveryReady: "Handa para sa pickup at delivery",
    recentReviews: "Mga Kamakailang Review",
    recentReviewsEmpty: "Wala pang kamakailang review. Ikaw ang unang magbigay ng feedback.",
    faq: "FAQ",
    faqTurnaroundQ: "Gaano kabilis matatapos ang labada ko?",
    faqTurnaroundA: "Karamihan ng karaniwang order ay natatapos sa loob ng 24 oras depende sa dami at available na slot.",
    faqDelicatesQ: "Pwede bang isama ang delicate na damit?",
    faqDelicatesA: "Oo. Pwedeng i-handle ang delicates gamit ang gentle-cycle o add-on care options sa menu.",
    faqPaymentQ: "Anong mga paraan ng bayad ang tinatanggap?",
    faqPaymentA: "Maaari mong piliin ang gusto mong payment option sa checkout bago i-confirm ang booking.",
    showBucket: "Ipakita ang Bucket",
  },
};

const CUSTOMER_CEB: CustomerDictionary = {
  ...CUSTOMER_EN,
  navigation: {
    home: "Home",
    favorites: "Paborito",
    requests: "Mga Order",
    settings: "Account",
    explore: "Pangita",
  },
  home: {
    ...CUSTOMER_EN.home,
    specialOffersTitle: "Mga Espesyal nga Offer",
    seeAllVouchers: "Tan-awa tanang voucher",
    featuredLaundromatsTitle: "Mga Gipili nga Laundromat",
    serviceMapTitle: "Mapa sa Serbisyo",
    noVerifiedShopsYet: "Wala pay verified nga shop.",
    noFavoriteShopsYet: "Wala ka pay paborito nga laundromat.",
    setLocationLabel: "Ibutang ang lokasyon",
    phoneRequiredTitle: "Ibutang ang imong contact number una mag-checkout",
    phoneRequiredBody: "Pwede ka mo-browse karon, pero kinahanglan og valid nga phone number una mo-order.",
    updateProfileCta: "I-update ang Profile",
  },
  settings: {
    ...CUSTOMER_EN.settings,
    editProfile: "Usba ang Profile",
    paymentMethod: "Paagi sa Pagbayad",
    language: "Pinulongan",
    helpCenter: "Tabang",
    logout: "Mag-logout",
    readyToLeave: "Mobiya na ka?",
    leavingDescription: "Ma-sign out ka sa TapWash.",
    staySignedIn: "Magpabilin",
    confirmSignOut: "Oo, Mag-sign Out",
    notSet: "Wala pa",
    myProfile: "Akong Profile",
    saveProfile: "I-save ang Profile",
    passwordSecurity: "Password ug Seguridad",
    updatePassword: "I-update ang Password",
    profileSaved: "Na-update na ang profile.",
    passwordSaved: "Na-update na ang password.",
    addPaymentPreference: "Pagdugang og Paagi sa Pagbayad",
    cashOnDelivery: "Bayad inig abot (COD)",
    setDefaultCheckout: "Himoang default sa checkout",
    savePreference: "I-save",
    noSavedPreferences: "Wala pay na-save.",
    setDefault: "Himoang default",
    remove: "Tangtangon",
    paymentPreferenceSaved: "Na-update ang paagi sa pagbayad.",
    languageSaved: "Na-save ang pinulongan.",
    supportTicketSubmitted: "Napadala na ang imong support ticket.",
    contactSupport: "Kontaka ang Support",
    contactSupportBody: "Isulti kanamo ang problema ug motubag mi dayon.",
    shortSubjectPlaceholder: "Mubo nga subject",
    describeIssuePlaceholder: "Ihulagway ang problema",
    submitTicket: "Ipadala ang Ticket",
    mySupportTickets: "Akong mga Support Ticket",
    noTickets: "Wala pay ticket.",
  },
  requests: {
    ...CUSTOMER_EN.requests,
    searchPlaceholder: "Pangitaa ang mga order...",
    active: "Aktibo",
    completed: "Nahuman",
    cancelled: "Gikansela",
    bookingConfirmed: "Kumpirmado na ang booking. Diri nimo makita ang live updates.",
    emptyStateBody: "Makita diri ang imong mga order human ka mag-book.",
    bookLaundry: "Mag-book og Laundry",
    justBooked: "Bag-o lang gi-book",
    pickupPrefix: "Pickup:",
    totalPrefix: "Total:",
    paymentPrefix: "Bayad:",
    trackLaundry: "Sundan ang Laundry",
  },
  shop: {
    ...CUSTOMER_EN.shop,
    goBack: "Balik",
    share: "I-share",
    shareCopied: "Nakopya ang link sa shop.",
    shareFailed: "Dili ma-share ang shop karon.",
    startingFrom: "Sugod sa",
    capacitySuffix: "kg kapasidad",
    about: "Mahitungod",
    jumpTo: "Adto sa",
    services: "Mga Serbisyo",
    noServices: "Wala pay serbisyo.",
    careOptions: "Mga Care Option",
    popularAddons: "Mga Sikat nga Add-on",
    recentReviews: "Mga Review",
    recentReviewsEmpty: "Wala pay review. Ikaw ang una!",
    faqTurnaroundQ: "Unsa kadugay mahuman akong labhonon?",
    faqTurnaroundA: "Kasagaran mahuman sulod sa 24 oras depende sa gidaghanon ug sa slot.",
    faqDelicatesQ: "Pwede ba ang delikado nga sinina?",
    faqDelicatesA: "Oo. Pilia ang gentle-cycle o care add-on sa menu.",
    faqPaymentQ: "Unsa nga bayad ang gidawat?",
    faqPaymentA: "Pilia ang imong gusto nga bayad sa checkout una i-confirm ang booking.",
  },
};

const CUSTOMER_DICTIONARY: Record<SupportedLanguage, CustomerDictionary> = {
  en: CUSTOMER_EN,
  tl: CUSTOMER_TL,
  ceb: CUSTOMER_CEB,
  ar: CUSTOMER_EN,
  hi: CUSTOMER_EN,
  ur: CUSTOMER_EN,
  bn: CUSTOMER_EN,
  fa: CUSTOMER_EN,
  ne: CUSTOMER_EN,
  si: CUSTOMER_EN,
};

export function getAuthDictionary(locale: SupportedLanguage): AuthDictionary {
  return AUTH_DICTIONARY[locale] ?? AUTH_DICTIONARY.en;
}

export function getCustomerDictionary(locale: SupportedLanguage): CustomerDictionary {
  return CUSTOMER_DICTIONARY[locale] ?? CUSTOMER_DICTIONARY.en;
}

export function formatPaymentMethodLabel(method: "cod" | "gcash" | "card", locale: SupportedLanguage): string {
  const dictionary = getCustomerDictionary(locale);
  if (method === "cod") {
    return dictionary.settings.cashOnDelivery;
  }
  if (method === "gcash") {
    return "GCash";
  }
  return dictionary.settings.card;
}
