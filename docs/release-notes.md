# Release notes — Only Macros

The text below goes into **App Store Connect → the version → What's New in This
Version**. Newest first. Apple requires this field on every update, and it is
shown to users on the App Store listing, so it stays plain and describes only
what someone would notice.

---

## How to ship

From 1.0.10, JavaScript-only bug fixes can go out as over-the-air updates
from our own server (`server/updates`), never Expo's: `npm run update:preview`,
check it on a phone switched to the test channel (hold the version line on the
Premium page for 2 seconds), then `npm run update:promote`. An update only reaches the version in
app.json, so check which version is live on the App Store first and publish to
every one still in use. Anything native, or a new feature, still goes out as an App Store release. Any computer with the
repo and the signing key (`.keys/private-key.pem`, never committed; keep a
backup off the computer) can publish: the script first downloads every update
that's live, and stops rather than deploy without them. (EAS Update was tried for
1.0.3 and taken back out because Expo's hosted service means declaring Crash
Data; the self-hosted server collects nothing.)

The AI search server (`server/ai-search`) deploys separately with
`npx wrangler deploy` from that folder, and needs no app release.

1. Bump `version` in app.json. A version that's already live on the store is
   rejected on upload (ITMS-90062).
2. `npx eas-cli@latest build --platform ios --profile production --auto-submit --non-interactive`
   — builds, then uploads to App Store Connect. The build lands in TestFlight.
   On Expo's free plan the upload waits in a queue (about 75 minutes for
   1.0.11), then Apple processes it for another 10–20.

   **From April 2027, Xcode 27 is required** (ITMS-90725, warned on 1.0.11's
   build 43, which used the iOS 26 SDK). Before the first App Store build from
   then on, make sure EAS builds with Xcode 27: set the production profile's
   `ios.image` in eas.json to one with Xcode 27, and update Expo to an SDK that
   supports it if needed. That build is a new runtime, so test it on TestFlight
   as usual. OTA updates aren't affected.
3. In App Store Connect: new version, select the build, paste What's New from
   below, update the review notes if the app changed, submit for review.

---

## 1.0.15

Build 47, submitted for review on 2027-01-01. Nine new screenshots on a dark page with a quiet glow, in this order: logging,
Smart Search, Runner fueling, Meals, Daily Targets, scan, Recipes, Saved foods,
calendar. The app adds the shorter Smart Search page (where the numbers came
from sits under the macros); the rest had already gone out over the air.

```
• Swipe to earlier days on the main screen and add to them.
• Add several saved foods at once.
• The Calendar shows your targets and your monthly average macros.
• A simpler Smart Search that shows where its numbers came from.
```

---

## 1.0.14

Build 46, live since 2026-12-26. New App Store screenshots. The app itself is
commit 0d5b4f4 with only the version number changed, built from a copy of this
repo.

```
Updated App Store screenshots give you a closer look at logging macros, adding saved meals, and setting daily targets.
```

Sent over the air to 1.0.11 through 1.0.14 on 2026-12-27: sliding back to
earlier days, targets and monthly average macros in the Calendar, adding several
saved foods at once, meals and recipes that save as they're changed, and their
What's New pages.

---

## 1.0.13

Build 45, live since 2026-12-24. Nine new screenshots on a gradient of the app's colours, in this order: logging,
Meals, Daily Targets, scan (without the old camera hint), Smart Search, Recipes,
Saved foods, calendar, Runner fueling. Everything below had already gone out
over the air to 1.0.11 and 1.0.12.

```
• Runner fueling: your Weekly Plan now starts from what you ran last week.
• Runner fueling sets your targets once you've run 3 times in 7 days, or filled in this week's plan.
• Small fixes.
```

---

## 1.0.12

Build 44, submitted for review on 2026-12-19. Nine screenshots, in this order:
logging, Smart Search, Runner fueling, Meals, Recipes, Daily Targets, scan,
Saved foods, calendar. (1.0.11 had seven: logging, Daily Targets, Smart Search,
scan, Saved foods, calendar, Runner fueling.) The scan screenshot in App Store
Connect still shows the old "Pinch to zoom · Tap to focus" line: screenshots are locked while a
version is in review, so swap it with the next version.

```
• New in Premium: Meals & Recipes. Save your usual meals and recipes, then add them to today in one tap.
• Progress rings show how close you are to your daily targets.
• A cleaner, bolder look.
```

---

## 1.0.11

Build 43. New screenshots (seven, with Daily Targets) and the Daily Targets
description go in with it.

```
• New in Premium: Daily Targets. Answer a few questions about you and your goal, or type in your own, and get daily calorie and macro targets. Show them under your daily totals to see what's left.
• Daily Targets can use the calories you burn and your weight from Apple Health.
• Daily Targets and Runner fueling now share one button at the top of the main screen. On days your training plan covers, Runner fueling sets your targets, and you can switch that off.
• Runner fueling: a new Gain goal, for building back after under-fuelling.
• Runner fueling: use Apple Health's calories burned for your day outside training.
• Scan a label: the camera shows where to fit the label.
• A new title on the main screen.
```

---

## 1.0.9

Submitted 2026-11-16 with build 40, automatic release. Subtitle "Protein, Carbs
& Fat Counter" and new keywords go live with it.

```
• A new icon.
• A scan button on the main screen that opens the camera straight away, with Choose photo right on the camera.
• Runner fueling: log cross-training on any day, with minutes and effort, or let Apple Health fill it in.
• Runner fueling: connected Apple Health but haven't entered a plan? Your last 7 days of runs set your targets.
• Runner fueling: a simpler layout, with your targets and today's totals side by side and how far over or under you are.
• A Done button on every keyboard.
• Search with AI is now Smart Search.
```

---

## 1.0.8

Runner fueling now has its own button at the top of the main screen, next to
the menu, so you can switch back and forth in one tap.

Step back to an earlier day in Runner fueling to see what was recommended next
to what you logged, and the difference.

Fixed: a running day set to 0 miles now counts as a rest day, instead of
keeping that day's carb target and leaving no room for fat.

---

## 1.0.7

New: Only Macros Premium. Describe what you ate in your own words — "half a
quart of cookie dough ice cream from the farm stand" — and Search with AI
finds the product's nutrition label, or estimates from similar foods, and
works out the servings. The answer fills an editable form so you can check it
before adding it.

Premium is $3.99 a month or $29.99 a year and also includes Runner fueling.
If you already used Runner fueling, it stays free for you. Logging, label
scanning, saved foods and the calendar are free as always.

Also new: add a saved food to any earlier day from the calendar.

---

## 1.0.6

Runner fueling can now read your runs from Apple Health. Connect it once and
each of the last 7 days fills in with how far you actually ran — from Apple
Watch, or apps like Garmin Connect and Strava that save runs to Health — so
your targets and your recent energy availability use real mileage. It's read
on your phone and never sent anywhere.

You can also step back through the last 7 days and set any day's distance by
hand, which always wins over Health.

---

## 1.0.5

Scan a nutrition facts label: take a photo, say how many servings, and the
carbs, protein and fat are added for you — to today or any day before. The
label is read on your phone and the photo isn't kept.

Saved foods: keep the foods you eat often, then pick one under the macro fields
and set the servings. Save straight from a scanned label, or add your own.

The calendar and Runner fueling have moved into the new menu at the top right.

---

## 1.0.4

Runner fueling now shows the day's mileage right beside your calorie target.
Scroll it to what you're actually running and the calories and macros follow.
Until you change it, it's what's left of your weekly mileage spread over the
running days left, so a long day early in the week shortens the rest and a
skipped day lengthens them.

---

## 1.0.3

New for runners: Runner fueling. Tap the button in the bottom-left for daily
calorie and macro targets that follow your training — more carbs on workout and
long-run days — built on published sports-nutrition research. It won't put you
into a deficit when there are warning signs of under-fuelling, and like
everything else in the app, what you enter stays on your phone.

Also: the calendar's monthly average now leaves out today until the day is
over, so it's no longer pulled down by a day you're still logging.

---

## 1.0.2

Edit any day from the calendar.

Tap a day to see its breakdown, then the pencil at the top right of that card.
From there you can type the day's total in directly, add macros to a day you
forgot to log, or delete an entry you got wrong.

---

## 1.0.1

Fixed a bug that could leave the app on an empty screen at launch, and corrected
the layout on iPad.
