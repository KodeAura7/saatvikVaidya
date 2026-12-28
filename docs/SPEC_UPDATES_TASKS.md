# Spec update tasks: Registration, verification and Dr. Talk

Source: the uploaded "Registration, verification and Dr. Talk" spec. Gap audit done 2026-12-27 (read-only; nothing built yet). Size S/M/L. "Mig" = needs a database migration.
Status: **PLANNED** unless noted. Items marked ⛔ wait for an owner decision (see the questions in the hand-off message).

## A. Registration and profile
- A1 DONE (2026-12-27) 24-category "I am a…" taxonomy: split discipline and role; replace the 6 `UserType` rows; map existing users; searchable select. L, Mig.
- A2 DONE (2026-12-27) Sign-up form: separate First/Last name, "Create My Account" and "Already have an account? Sign In" copy, show/hide password and rules. M, Mig.
- A3 PARTLY DONE (2026-12-28, email part: link-based verification, no code at sign-in; WhatsApp OTP and mobile parts still wait on the owner decision) ⛔ Mobile verification: WhatsApp OTP with SMS fallback, link-based email verification, duplicate-number prompt (Sign In / Forgot Password). M-L.
- A4 DONE (2026-12-27) Verification statuses: add Incomplete and Additional Information Required, Resubmit, field-level correction requests, Declined with reason and support contact. M, Mig.
- A5 DONE (2026-12-27) Step 2 professional profile per category, saved draft, "Complete My Profile" / "Do It Later" banner. L, Mig.
- A6 DONE (2026-12-27) Shared address form with PIN lookup (district and locality fields, late-response and edit-preservation rules, "Enter Address Manually"), used in profile, billing, shipping, checkout, Build Your Brand "Marketed By". L, Mig. ⛔ lookup provider.
- A7 DONE (2026-12-27) Step 3 interests picker, editable in My Profile. M, Mig.
- A8 DONE (2026-12-27) 1,000 coin reward trigger (once per account) and eligibility. S.
- A9 DONE (2026-12-28) Multiple roles per account, reviewed separately. L, Mig.
- A10 DONE (2026-12-28) Admin: request corrections, per-role review, filters (discipline, location, qualification, interests, purchases, promo opt-in). M.
- A11 DONE (2026-12-27) Return to original page/post after sign-in, keep drafts (verify first). S.

## B. Dr. Talk
- B1 DONE (2026-12-27) Role-capability matrix (comment / text / media / poll) replacing the doctor-only `canWriteThreads`; every signed-in member can reply. L, Mig. ⛔ role mapping (depends on A1).
- B2 DONE (2026-12-27) Tag library (457 tags, 20 groups, aliases, max 3 per post, admin add/rename/merge/deactivate). L, Mig.
- B3 DONE (2026-12-27) Moderation states (published, under review, changes needed, not published, withdrawn), review log, appeals, author notices; replace report-count auto-hide. L, Mig. ⛔ reviewers.
- B4 DONE (2026-12-27) Reports: 15 reasons, optional context, comments covered. S-M, Mig.
- B5 DONE (2026-12-27) Composer rework: heading, required topic from the 12, topic suggestion, preview, community reminder. M.
- B6 DONE (2026-12-27) Close comments ("Comments are closed."). S, Mig.
- B7 DONE (2026-12-27) Visitor gate: 3 posts, blur the rest, "Join the Conversation". S-M.
- B8 DONE (2026-12-28) Tabs (For You, Following, Latest, Questions, Saved collections) and filters (discipline, posted by, date, trending, verified, unanswered, apply/reset, restore scroll). M-L.
- B9 DONE (2026-12-28) Identity layout (avatar, category and role label, self-declared mark, same on comments). M.
- B10 DONE (2026-12-28) Block / Mute / Not Interested. M, Mig.
- B11 DONE (2026-12-28) Restricted clinical cases. M, Mig. Authorised = admin-approved professional profile in a professional category (owner decision), plus staff.
- B12 DONE (2026-12-28) Comment media, video upload. M-L.

## C. Pricing, search, sharing
- C1 DONE (2026-12-27) Brand-level professional pricing (Sabka Vaidya 40%; Pranacharya and Flowgra 35% up to cart MRP ₹10,000 inclusive, 40% above), cart-level MRP pass, tests at ₹10,000 and ₹10,001. L, Mig.
- C2 DONE (2026-12-28) Universal search tabs (All, Posts, Courses, Products, Videos, Books, People) and extra sources (Live, Top Brands, Build Your Brand, quizzes); relevance ranking. L.
- C3 DONE (2026-12-27) Hindi / Sanskrit / Hinglish matching via alias table. M-L, Mig.
- C4 DONE (2026-12-27) Search access audit (exclude held / case posts) and Dr. Talk "Posts first, search all". S. (Held and hidden posts are excluded. Restricted clinical cases are excluded too since B11, 2026-12-28: the C4 remainder is done.)
- C5 DONE (2026-12-28) Safe public post previews (`generateMetadata`, no restricted text). M.
- C6 DONE (2026-12-27) Website share card: finish the description, commit `public/brand/share.jpg` (1200x630), base URL from env. S. (Uncommitted edits already in `layout.tsx`, `site.ts`.)
