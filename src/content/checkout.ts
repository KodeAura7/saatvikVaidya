// Strings for /checkout, the test payment screen, the confirmation and
// failure pages, and the order messages. Keep user-facing text here so Hindi
// can be added later.

const count = (n: number) => n.toLocaleString("en-IN");

export const checkout = {
  metaTitle: "Checkout",
  eyebrow: "Checkout",
  title: "Almost there.",
  titleEmphasis: "Where should we deliver?",
  // Carts with only courses or ebooks: nothing is delivered, the address
  // goes on the GST invoice.
  digitalTitleEmphasis: "Where should we send the invoice?",

  /** The Top Brands review page: banner, then delivery, cart and payment sections. */
  review: {
    eyebrow: "Purchasing desk",
    title: "Review your order",
    line: "Check your pack rates and delivery details before placing an order.",
    deliveryKicker: "Delivery details",
    cartKicker: "Your cart",
    cartTitle: "Pack prices",
    paymentKicker: "Payment details",
    paymentTitle: "How you will pay",
    paymentLine: "Choose whether to use your Saatvik Coins. The payment step comes after you place the order.",
    summaryKicker: "Order summary",
    summaryTitle: "Purchase estimate",
  },

  steps: {
    address: "Delivery address",
    addressDigital: "Billing address (for your invoice)",
    review: "Review and pay",
  },

  address: {
    billingTitle: "Where should we send the invoice?",
    pickLabel: "Choose a delivery address",
    none: "Add the address we should deliver to.",
    add: "Add a new address",
    edit: "Edit",
    editLabel: (name: string) => `Edit address for ${name}`,
    cancel: "Cancel",
    save: "Save address",
    saved: "Address saved",
    formTitleNew: "New address",
    formTitleEdit: "Edit address",
    phoneLine: (phone: string) => `Phone: ${phone}`,
    fields: {
      name: "Full name",
      phone: "Mobile number",
      phoneHelp: "10 digits. The courier may call this number.",
      line1: "Complete Address",
      line1Help: "House or flat number, building and street.",
      line2: "Area or street (optional)",
      landmark: "Landmark",
      city: "City / Town",
      state: "State",
      chooseState: "Choose a state",
      pincode: "PIN Code",
      locality: "Locality / Area / Village",
      district: "District",
    },
    errors: {
      name: "Enter the full name of the person receiving the order.",
      phone: "Enter a 10-digit Indian mobile number.",
      line1: "Enter the complete address: house or flat number, building and street.",
      line2: "Keep this under 200 characters.",
      landmark: "Keep this under 120 characters.",
      city: "Enter the city or town.",
      state: "Choose the state or union territory.",
      pincode: "Enter a 6-digit PIN code.",
      locality: "Keep this under 120 characters.",
      district: "Keep this under 100 characters.",
      pincodeState: "This PIN code isn't in the state you chose. Check both.",
      tooMany: (n: number) =>
        `You can save up to ${count(n)} addresses. Edit one of them instead.`,
      notFound: "That address wasn't found. Refresh the page and try again.",
      form: "Check the highlighted fields.",
    },
  },

  /** Printed as the "pack" of an ebook line on orders and invoices (P1.8). */
  ebookPackSize: "Ebook, PDF download",

  summary: {
    title: "Order summary",
    quantity: (n: number) => `Qty ${count(n)}`,
    lineLabel: (name: string, n: number) => `${name}, quantity ${count(n)}`,
    editCart: "Edit cart",
  },

  place: {
    button: "Place order and pay",
    note: "You'll see the payment screen next. Prices are checked again when you place the order.",
    manualButton: "Place order",
    manualNote:
      "You'll see how to pay by QR code or bank transfer next. Prices are checked again when you place the order.",
    requestNote:
      "No payment is taken on the site. Our team will call you to confirm the order and share how to pay. Prices are checked again when you place the order.",
    needAddress: "Choose or add a delivery address first.",
    errors: {
      address: "Choose a delivery address.",
      empty: "Your cart is empty.",
      cartChanged:
        "Something in your cart changed (price, stock or availability). Check your cart and try again.",
      paymentsOff: "We can't take payment for this order right now. Please call us.",
      checkoutOff: "We're not taking new orders right now. Please try again later.",
      coins: "Your coins changed, so they couldn't be used. Check the summary and try again.",
      generic: "We couldn't place your order. Please try again.",
    },
  },

  paymentsOff: {
    title: "We can't take this order online yet",
    line: (phone: string) =>
      `Please call ${phone} and our team will place the order with you.`,
  },

  pay: {
    metaTitle: "Payment",
    eyebrow: "Payment",
    title: "Pay for your order",
    testBadge: "Test mode",
    testTitle: "Test payment: no money is taken",
    testLine:
      "This is a practice payment screen for testing. Choose what should happen to see how the order continues.",
    order: (number: string) => `Order ${number}`,
    amount: "Amount to pay",
    attempt: (n: number) => `Attempt ${count(n)}`,
    success: "Simulate success",
    failure: "Simulate failure",
    start: "Continue to payment",
    noAttempt: "This order isn't waiting for a payment right now.",
    request: {
      pageTitle: "Your order is received",
      amount: "Order total",
      badge: "Order received",
      title: "Thank you. We have your order.",
      line: "You don't need to pay anything on this site. Our team will call you soon to confirm the order and tell you how you can pay.",
      nextTitle: "What happens next",
      next: "We will contact you on the phone number you gave for delivery. Your order is confirmed after we receive your payment. You can follow it under My orders.",
      reference: "Your order number",
      callUs: (phone: string) => `Not heard from us in a day? Please call ${phone}.`,
    },
    manual: {
      badge: "Pay by QR or bank transfer",
      title: "Your order is placed. Now pay to confirm it.",
      line: "Your order is saved, but it is not confirmed until we receive your payment. Pay the exact amount shown, either by scanning the QR code or by bank transfer.",
      scanTitle: "Scan with any UPI app",
      scanLabel: (amount: string) => `UPI QR code for ${amount}`,
      upiId: "UPI ID",
      bankTitle: "Or pay by bank transfer",
      payee: "Name",
      bankName: "Bank",
      accountNumber: "Account number",
      ifsc: "IFSC code",
      reference: "Add this order number to the payment note",
      note: "Good to know",
      afterTitle: "After you pay",
      after:
        "You don't need to do anything else on this page. Our team checks payments by hand, usually within a few working hours. Once yours is found, your order shows as Confirmed under My orders. Still waiting after a day? Please call us.",
      notReady: (phone: string) =>
        `Our payment details are not set up yet. Please call ${phone} and we will share them.`,
      viewOrders: "View my orders",
    },
  },

  confirmation: {
    metaTitle: "Order confirmed",
    eyebrow: "Order confirmed",
    title: "Thank you!",
    titleEmphasis: "Your order is confirmed.",
    line: (number: string) =>
      `Order ${number} is paid. We'll pack it and keep you posted.`,
    testNote: "This was a test payment: no money was taken.",
    orderNumber: "Order number",
    placedOn: "Placed on",
    paid: "Amount paid",
    deliverTo: "Delivering to",
    items: "Items",
    trackingLine: "Follow its delivery step by step on your order page.",
    viewOrder: "View order and tracking",
    continueShopping: "Continue shopping",
  },

  failed: {
    metaTitle: "Payment failed",
    eyebrow: "Payment failed",
    title: "The payment didn't go through.",
    titleEmphasis: "Your order is saved.",
    line: (number: string) =>
      `Order ${number} is waiting for payment. Your cart and our stock haven't changed, so you can try again.`,
    outOfStock:
      "An item in this order sold out before the payment finished, so the payment was stopped. No money was taken.",
    tryAgain: "Try again",
    backToCart: "Back to cart",
  },

  status: {
    pending_payment: "Waiting for payment",
    paid: "Paid",
    payment_failed: "Payment failed",
    cancelled: "Cancelled",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    returned: "Returned",
  },

  /** Emails and SMS about store orders (src/server/notify/orders.ts). */
  messages: {
    /** To the buyer, the moment the order is placed (QR, bank or phone payment). */
    placed: {
      subject: (number: string) => `We've received your order ${number}`,
      preheaderManual: (total: string) => `Order total ${total}. Pay by QR code or bank transfer to confirm it.`,
      preheaderRequest: "Our team will call you soon to confirm it.",
      heading: "Thank you! We've received your order.",
      line: (number: string) => `Your order ${number} is saved. Here's everything in it.`,
      brandNext:
        "Once your payment arrives, our team will prepare your label proof and share it with you to approve before anything is printed.",
      sms: (number: string, total: string) =>
        `Saatvik Vaidya: we've received order ${number} (${total}). It is confirmed once we receive your payment.`,
    },
    /** To the buyer: the payment arrived. */
    confirmed: {
      subject: (number: string) => `Your order ${number} is confirmed`,
      preheader: "We've received your payment. We'll let you know as soon as your order ships.",
      heading: "Payment received. Your order is confirmed!",
      line: (number: string) =>
        `Thank you for shopping with us. We've received the payment for order ${number}, and we'll pack it with care and email you as soon as it ships.`,
      digital: "Your courses and ebooks from this order are ready now. Open them from My account.",
      sms: (number: string, total: string) =>
        `Saatvik Vaidya: order ${number} is confirmed. Paid ${total}. We'll let you know when it ships.`,
    },
    /** To the team: a new store order. */
    staff: {
      subject: (number: string, total: string, customer: string) => `New order ${number}: ${total} from ${customer}`,
      brandSubject: (number: string, brandName: string, total: string) =>
        `New brand order ${number}: ${brandName} (${total})`,
      heading: (number: string) => `New order ${number}`,
      brandHeading: (number: string) => `New brand order ${number}`,
      line: (customer: string, total: string) => `${customer} just placed an order for ${total}.`,
      manual:
        "It waits for payment by QR code or bank transfer. Mark it paid on the order page once you see the money arrive.",
      request:
        "Please call the customer to confirm the order and agree how they'll pay. Mark it paid on the order page once the money arrives.",
    },
  },
} as const;

export type OrderStatusKey = keyof typeof checkout.status;
