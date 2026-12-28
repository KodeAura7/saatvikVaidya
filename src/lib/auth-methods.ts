// Which sign-in methods the sign-in modal offers.
//
// Phone (SMS code) sign-in and sign-up are hidden for now: there is no SMS
// provider yet, so codes would only reach the server log. The server side
// still works; set this to true once SMS delivery (MSG91) is live to bring
// the Mobile tab back. Email (sign up and sign in with a password; the email is confirmed by a link)
// is always offered.
export const phoneSignInEnabled = false;
