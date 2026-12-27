// Sign-in / register modal, the signed-in header menu and the reset-password
// page. Error messages returned by the server are in ./auth.ts. Keep
// user-facing text here so Hindi can be added later.

export const signIn = {
  eyebrow: "SAATVIK VAIDYA · MEMBER ACCESS",
  title: "Sign in to Saatvik",
  description: "Use your member account for your learning and practice.",
  tabs: {
    label: "Sign in with",
    mobile: "Mobile",
    email: "Email",
  },
  phone: {
    label: "Mobile number",
    placeholder: "Enter 10-digit number",
    submit: "Continue with OTP",
  },
  otp: {
    heading: "Enter your code",
    sentTo: (phone: string) => `We sent a 6-digit code by SMS to ${phone}.`,
    changeNumber: "Change number",
    label: "6-digit code",
    incomplete: "Enter all 6 digits of the code.",
    submit: "Verify and continue",
    resend: "Resend code",
    resendIn: (seconds: number) =>
      `Resend code in 0:${String(seconds).padStart(2, "0")}`,
    resent: "We sent a new code.",
  },
  devOtp: {
    label: "Dev only",
    code: "Latest code",
    waiting: "Waiting for the code…",
    note: "Shown because DEV_SHOW_OTP=true. Never shown in production.",
  },
  register: {
    heading: "Welcome to Saatvik Vaidya!",
    lead: "Join a community built for AYUSH professionals. Learn, connect and grow your practice.",
    firstName: "First Name",
    lastName: "Last Name",
    firstNameError: "Enter your first name.",
    lastNameError: "Enter your last name.",
    mobile: "Mobile / WhatsApp Number",
    mobileError: "Enter a valid 10-digit Indian mobile number.",
    userType: "I am a…",
    userTypeError: "Choose who you are.",
    userTypeSearch: "Search categories",
    userTypeSearchPlaceholder: "Search, for example Unani or pharmacy",
    userTypeGroup: "Choose a group",
    userTypeOptions: (group: string) => `${group}: choose one`,
    userTypeNoMatch: "No category matches. Try another word.",
    userTypeChosen: (label: string) => `Selected: ${label}`,
    professionalNote:
      "You'll add your professional details after signing up. Professional prices unlock once our team verifies them. Until then you'll see retail prices.",
    termsLead: "I agree to the",
    termsLink: "Terms of Use",
    termsJoin: "and",
    privacyLink: "Privacy Policy",
    newTab: "(opens in a new tab)",
    termsError: "Please accept the terms to continue.",
    marketing:
      "Send me offers, new launches and learning updates. You can stop these any time. (Optional)",
    submitPhone: "Create My Account",
    unavailable:
      "Sign-up isn't available right now. Please try again in a few minutes.",
    alreadyRegistered: {
      email: "This email is already registered.",
      mobile: "This mobile number is already registered.",
      lead: "Sign in to your account, or reset your password if you've forgotten it.",
      signIn: "Sign In",
      forgot: "Forgot Password?",
    },
  },
  email: {
    signInHeading: "Sign in with email",
    registerHeading: "Create Your Account",
    forgotHeading: "Reset your password",
    email: "Email",
    registerEmail: "Email Address",
    emailPlaceholder: "you@example.com",
    password: "Password",
    newPassword: "Create Password",
    passwordRules:
      "At least 8 characters. Not a common password such as password123.",
    passwordRequired: "Enter your password.",
    forgot: "Forgot password?",
    submit: "Sign in",
    toRegister: "New to Saatvik Vaidya?",
    toRegisterLink: "Create an account",
    registerSubmit: "Create My Account",
    toSignIn: "Already have an account?",
    toSignInLink: "Sign In",
    forgotLead:
      "Enter the email you signed up with and we'll send you a link to choose a new password.",
    forgotSubmit: "Send reset link",
    forgotSent: (email: string) =>
      `If an account uses ${email}, we've sent it a link to reset the password. The link works for 60 minutes.`,
    backToSignIn: "Back to sign in",
  },
  verifyEmail: {
    heading: "Confirm your email",
    sentTo: (email: string) =>
      `We sent a 6-digit code to ${email}. It can take a minute; check your spam folder too.`,
    changeEmail: "Use a different email",
  },
  privacyNote:
    "By continuing, you agree to our Terms and Privacy Policy. Marketing messages are optional.",
  welcome: (name: string) => `Welcome, ${name}`,
  welcomeBack: "You're signed in.",
  registered: "Your profile is ready.",
  errors: {
    generic: "Something went wrong. Please try again.",
    network:
      "We couldn't reach the server. Check your connection and try again.",
    retryIn: (minutes: number) =>
      `You can try again in about ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
  },
  menu: {
    trigger: (name: string) => `Account menu, ${name}`,
    subtitle: "My account",
    account: "My account",
    orders: "My orders",
    brandOrders: "My brand orders",
    admin: "Admin panel",
    reportProblem: "Report a problem",
    signOut: "Sign out",
    signingOut: "Signing out…",
    signedOut: "You're signed out.",
  },
  resetPage: {
    title: "Choose a new password",
    eyebrow: "Account",
    lead: "Pick a password you don't use anywhere else. Signing in again on your other devices will be needed afterwards.",
    submit: "Save new password",
    done: "Your password has been changed.",
    doneLead: "Sign in with your new password to continue.",
    signIn: "Sign in",
    invalid: "This reset link has expired or was already used.",
    invalidLead: "Ask for a new link from the sign-in window.",
    requestNew: "Get a new link",
  },
} as const;
