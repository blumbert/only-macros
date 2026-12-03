# App Review notes — Only Macros

Paste everything below the line into **App Store Connect → App Review
Information → Notes** for every submission. Apple asked for it once under
Guideline 2.1; a standing copy in the Notes field prevents them asking again.

The field is plain text with a **4,000-character limit** — keep the body under
it, and keep markdown out of it (Apple shows asterisks literally).

---

DEVICES TESTED
iPhone 14, iOS 18.7.8.

WHAT THE APP DOES
A manual macro logger: carbs, protein and fat fields, "Add to today", and the day's totals. Top right: a scan button, a targets button (Daily Targets and Runner fueling, two tabs of one page) and the menu (Calendar, Saved foods, Smart Search, Premium).

The scan button opens the camera; Apple's on-device Vision reads the label and the photo is never uploaded or kept. HealthKit is optional and read-only: workouts (Runner fueling), plus active energy, resting energy and body mass when the user switches on a "Use ... Apple Health" option on either targets page. Nothing is written to Health and Health data never leaves the device.

PREMIUM
Auto-renewable subscriptions: com.lumbert.macros.premium.monthly ($3.99) and com.lumbert.macros.premium.yearly ($29.99). Premium unlocks Smart Search, Daily Targets and Runner fueling; everything else is free. People who used Runner fueling before 1.0.7 keep it free. Without one, these open the paywall: plan lengths and prices, renewal terms, Terms of Use and Privacy Policy links, Restore purchases.

Smart Search sends only the typed text to our server, which checks the subscription and asks Anthropic's Claude (with web search) for the nutrition. The answer fills an editable form, with sources, marked as an estimate. 60 a month.

HOW TO TEST
No login needed; Premium uses a Sandbox account.
1. Type numbers into C, P and F and tap "Add to today".
2. Scan button: photograph a nutrition label (or Choose photo), set 2 servings, switch on "Save to my foods", name it, tap "Add to today".
3. Tap "Saved food" under the fields and pick it.
4. Menu > Calendar, any day, then its pencil to edit it.
5. Menu > Premium: subscribe to either plan.
6. Menu > Smart Search: type "half a quart of Ben & Jerry's Cookie Dough ice cream", tap the sparkles button, wait 20-40 seconds, tap "Add to today".
7. Targets button > Daily Targets: answer the questions; the targets appear. "Show on the main screen" puts them under the day's totals. "Set my own targets instead" takes typed ones. With under 4 days of Health data the Health switch says so; that is expected.
8. Runner fueling tab: fill in the profile, goal "Lose", and the week's miles. Change a day's miles and the targets follow. Guardrail: a hip (femoral neck), pelvis or sacrum bone stress injury returns targets to maintenance. With a plan this week, Runner fueling sets the main screen's targets and Daily Targets says so.
9. "Connect Apple Health", allow Workouts: the last 7 days fill in. With no workouts it says so; that is expected.

DATA AND NETWORK
No analytics, advertising or crash-reporting SDKs, and no tracking. The log, targets, profiles, photos and Health data stay on the device. Network use is only RevenueCat (subscription status under an anonymous ID; no accounts), Smart Search (the typed text, to our server and Anthropic) and an expo-updates check on our own server for signed JavaScript bug-fix updates. Holding the version line on the Premium page for 2 seconds switches to our pre-release update channel; it unlocks nothing. App Privacy declares Purchase History and Other User Content, not linked to the user and not used for tracking.

HEALTH AND FITNESS
Not a medical device. Both targets pages say they are estimates from published research, not medical advice, and list sources (ACSM/AND/DC 2016, IOC REDs 2023, Mifflin-St Jeor 1990). No goal weights or weight-loss promises.
- Runner fueling: a loss goal is at most 300 kcal/day under maintenance, on rest and easy days only; none under 18, with a bone stress injury history, missed periods or low energy availability (the page points to a doctor). A Gain goal helps runners build back after under-fuelling.
- Daily Targets: loss goals are 0.25-0.75% of body weight a week, never below 1,500 kcal (men), 1,200 (women) or resting energy; none under 18 or while pregnant or breastfeeding.
