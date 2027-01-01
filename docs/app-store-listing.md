# App Store listing — Only Macros

The product page text. Each section below goes into the App Store Connect field
of the same name. The limits are Apple's; recount after any edit (as written:
name 25, subtitle 28, promotional text 110, keywords 95, description 3,758).

Premium is an auto-renewable subscription, so Guideline 3.1.2 requires the
description to keep its Terms of Use and Privacy Policy links (the last lines).

Name, subtitle, keywords and description only change with a new version;
promotional text can be changed any time. The name and subtitle live under App
Information, not on the version page.

The name is the store listing only. The name under the icon on the home screen
is `CFBundleDisplayName` in app.json ("Macros"), and changing it needs a new
build.

**Screenshots** (as of December 2026's App Store Connect): open the version's
**Media Manager** (`…/version/inflight/media-manager/iphone`). The 6.9" set
(1290×2796) goes under *iPhone with Dynamic Island (large display)* with its
Upload button, in file order; the required *medium display* slot and *iPhone
with Face ID (large display)* then use those automatically. Clear a slot first
with Remove All, which leaves the old images in the Asset Library. Keep the
iPad screenshot: the app supports iPad, so one is required. Generate the images
with `scripts/make-screenshots.cjs` (it needs a Chromium; with Edge mid-update,
`SHOT_BROWSER` pointed at Chrome worked).

**Subscription descriptions** (each subscription's English (U.S.) localization,
55 characters, shown on the purchase sheet): "Smart Search, Daily Targets &
Runner fueling, yearly" and "…, monthly". An edit waits for review next to the
live one and goes in with the next version.

Ground rules for this copy: every claim has to be true of the app as shipped.
No "#1", no "best", no weight-loss promises, no medical claims, and no other
apps' names (in the copy or in keywords — Apple rejects both).

---

## Name (30 max)

Only Macros: Easy Tracker

The name counts the most in search, so it carries a word people search for.
"Easy", not "Easiest": people type the plain word, and a superlative is a claim
Apple can question. "Macro tracker" still matches from "Macros" in the name
and "macro" in the keywords.

## Subtitle (30 max)

Protein, Carbs & Fat Counter

From 1.0.9 (1.0.8 has "Track macros in seconds"). The macro words people
search for count for more here than in the keywords, and "Easy" in the name
already says it is quick.

## Promotional text (170 max — can be changed any time, without review)

New in Premium: Meals & Recipes. Save your usual meals and recipes, then add a whole meal to today in one tap.

(Since 1.0.12. Before that: "New: Daily Targets. Calorie, carb, protein and fat targets worked out from your goal, or set your own, right under your daily totals. Part of Premium.")

## Keywords (100 max — comma-separated, no spaces; words in the name and subtitle are already indexed, so they're not repeated here)

calorie,macro,iifym,nutrition,label,scanner,food,log,diet,runner,cut,bulk,keto,meal,gym,fitness

## Description (4,000 max — only the first three lines show before "more", so they carry the page)

Most macro trackers make you search a food database, sit through ads and create an account before you can log a single meal. Only Macros doesn't.

Type your carbs, protein and fat. Tap add. Your totals and calories update instantly.

That's the point: logging fast enough that you actually keep doing it, every meal, every day. The macros you don't log are the ones you can't adjust.

SCAN A LABEL
Point your camera at a nutrition facts label. Only Macros reads the carbs, protein and fat, multiplies them by however many servings you had, and adds them to today — or to any day you forgot. The label is read on your phone, and the photo is never kept.

SAVED FOODS
Keep the foods you eat every week. Pick one under the macro fields, set the servings, tap add. Your usual breakfast takes two taps.

YOUR HISTORY AT A GLANCE
A calendar shows every day's macros and calories, with your monthly average. Missed a day or got one wrong? Fill it in or fix it later.

PREMIUM: DAILY TARGETS
Not sure what your numbers should be? Answer a few questions — your height, weight, age, how active you are and your goal, from losing to maintaining, recomping or gaining — and get daily calorie, carb, protein and fat targets, with how they were worked out. Or type in your own, the same every day or different for each day of the week. Show them under your daily totals and see what's left as you log. Connect Apple Health and your targets can use the calories you actually burn and your latest weight.

PREMIUM: RUNNER FUELING
Training for a race? Get daily calorie and macro targets that move with your mileage — more carbs on long-run and workout days — built on published sports-nutrition research. Connect Apple Health and each day fills in with how far you actually ran, from Apple Watch or any app that saves runs to Health; or scroll to the miles yourself. On days your training plan covers, Runner fueling sets your targets. It won't set a calorie deficit when there are warning signs of under-fuelling, and if you're building back from under-fuelling, there's a goal for that.

PREMIUM: SMART SEARCH
No label handy? Describe what you ate in your own words — "half a quart of cookie dough ice cream from the farm stand" — and Smart Search looks up the product's nutrition label, or estimates from similar products when it can't find one, and works out the servings for you. Every estimate lands in the same editable form as a scanned label, with where it came from, so you can check it before you add it.

PREMIUM: MEALS & RECIPES
Save your usual meals and recipes from your saved foods, then add a whole meal to today in one tap. Change any amount before you add it.

Premium is an optional subscription that unlocks Smart Search (60 searches a month), Daily Targets, Runner fueling and Meals & Recipes. Logging, label scanning, saved foods and the calendar are free, with no ads. If you used Runner fueling before Premium, it stays free for you.

PRIVATE BY DESIGN
No account. No ads. No tracking. Your log, your targets, your runner profile and your label photos never leave your phone, and Apple Health data is read on your phone and never sent anywhere. Smart Search sends only the words you type to an AI service, to look up the food.

Built for people who already know their numbers — lifters, runners, flexible dieters, and anyone following macros from a coach.

Premium is $3.99 a month or $29.99 a year in the US, billed to your Apple account. It renews automatically unless cancelled at least 24 hours before the end of the current period; manage or cancel it in your App Store account settings.
Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://github.com/blumbert/only-macros/blob/main/PRIVACY.md

## What's New in This Version (1.0.15)

See `release-notes.md`.
