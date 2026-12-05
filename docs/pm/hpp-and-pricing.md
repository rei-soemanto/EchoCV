# EchoCV Cost Price (HPP) and Plan Pricing

Cost price per practice session and per plan, the chosen plans and prices, the break-even point and a 12-month projection.

- **Updated:** 5 December 2026.
- **Exchange rate:** USD 1 = Rp18.417 (Bank Indonesia JISDOR, 4 December 2026).
- **Tax:** prices are before PPN 11% unless noted.
- **Sources:** each provider's pricing page, checked on 5 December 2026. Confirm them in each provider's dashboard before launch.

## 1. Summary

| Item | Value |
|---|---|
| Fixed cost | about **Rp1.030.808 a month** (about Rp12.369.692 a year) |
| Variable cost, 3-question Live session | **Rp1.002** |
| Variable cost, 3-question Upload session | **Rp1.542** |
| Worst case, Upload session with 3 retries and 5-minute videos | Rp4.176 |
| Paid plan margins, worst case, QRIS | **24% to 33%** |
| Break-even, worst case | 87 Pro monthly or 218 Live monthly users |
| Break-even, typical use (40% of the quota) | **37 Pro monthly or 75 Live monthly users** |
| Licence strategy | Stay on AGPL-3.0 with a public repo (Rp0). Before going closed-source, swap the four YOLO models for Apache-2.0 or BSD models (Rp0 licence). |

## 2. Fixed costs

| Item | USD | Rupiah per month | Rupiah per year |
|---|---|---|---|
| VPS for the web app (echocv.ked.my.id), replaces Vercel | $30 a month | Rp552.510 | Rp6.630.120 |
| Supabase Pro | $25 a month | Rp460.425 | Rp5.525.100 |
| .com domain, Hostinger renewal price | - | Rp17.492 | Rp209.900 |
| Google Cloud Storage, Jakarta, about 0,9 GB of models | $0.023 per GB a month | about Rp381 | about Rp4.572 |
| Google Secret Manager, 1 secret | first 6 versions free, $0.03 per 10.000 access calls | Rp0 | Rp0 |
| **Total** | | **about Rp1.030.808** | **about Rp12.369.692** |

Notes on the fixed costs:
- **Supabase Pro** includes:
  - one Micro compute instance;
  - 100.000 monthly active users;
  - an 8 GB database and 100 GB of file storage;
  - 250 GB of uncached and 250 GB of cached egress;
  - daily backups.
- **A cheaper VPS:** Hostinger KVM 2 costs $14.99 a month (Rp276.071) at the renewal price, or $8.79 (Rp161.885) at the 24-month promo price.
- **Domain:** the first-year promo is Rp109.900. The renewal with PPN is about Rp232.989 a year.

Costs that start only with growth:

| Item | Price |
|---|---|
| Resend email | Free: 3.000 emails a month at Rp0. Pro: 50.000 emails a month for $20 (Rp368.340). |
| Supabase file storage above the plan | Rp392 per GB a month |
| Supabase database above the plan | Rp2.302 per GB a month |
| Supabase egress above the plan, uncached | Rp1.658 per GB |
| Supabase egress above the plan, cached | Rp553 per GB |

## 3. Variable costs

### 3.1 Google Gemini API (content scoring, `gemini-3.5-flash`, paid tier)

| Item | USD | Rupiah |
|---|---|---|
| Input tokens | $1.50 per 1M | Rp27.626 per 1M |
| Output tokens, including thinking tokens | $9.00 per 1M | Rp165.753 per 1M |
| One answer: about 2.000 input and 1.500 output tokens | | **Rp304** |
| One 3-question session, no retries | | **Rp912** |

If requests are routed to Gemini 3.6 Flash, the prices are $1.50 per 1M input and $7.50 per 1M output tokens.

### 3.2 Google Cloud Run (speech service, Jakarta, 2 vCPU and 4 GiB)

| Item | USD | Rupiah |
|---|---|---|
| vCPU-second | $0.0000336 | Rp0,619 |
| GiB-second | $0.0000035 | Rp0,064 |
| Requests | $0.40 per 1M | Rp7.367 per 1M |
| **Our instance, per second of processing** | **$0.0000812** | **Rp1,50** |

- **Free allowance each month:** about 25 hours of processing (180.000 vCPU-seconds, 360.000 GiB-seconds and 2M requests).
- **Live mode:** the vision models run in the user's browser at no cost to us. The server only analyses speech, about 20 seconds per answer. That is Rp30 per answer, or **Rp90 per session**.
- **Upload mode:** a video is at most 180 seconds and 50 MB. The server runs ffmpeg, MediaPipe and YOLO on it. That is about Rp210 per video, or **Rp630 per session**.

### 3.3 Total per 3-question session

| Session | Gemini | Cloud Run | Total |
|---|---|---|---|
| Live | Rp912 | Rp90 | **Rp1.002** |
| Upload | Rp912 | Rp630 | **Rp1.542** |
| Upload, worst case (3 retries per answer, 5-minute videos) | Rp2.736 | Rp1.440 | Rp4.176 |

## 4. Midtrans payment fees

| Method | Fee |
|---|---|
| QRIS | 0,7%, PPN included. Check the dashboard for a possible 0% rate on payments up to Rp100.000. |
| GoPay, ShopeePay | 2%, PPN included |
| OVO, DANA | 1,5%. Check whether PPN is included. |
| Virtual account | Rp4.000 + PPN 11% = **Rp4.440** flat. That is 45% of a Flash Pass, so turn virtual accounts off for the cheap plans. |
| Credit or debit card | 2,9% + Rp2.000 + PPN 11% |

## 5. Plans and prices

Live and Upload are separate tiers. Upload is the reason to pay more. Every plan has a session limit, so no user can cost more than they pay. The margins below are the **worst case**: every user uses the full limit, and pays with QRIS.

| Plan | Price | Limit | Price after QRIS fee | Worst-case cost | Worst-case margin |
|---|---|---|---|---|---|
| Free | Rp0 | 3 Live sessions a month, no Upload | - | Rp3.006 a month | - |
| Flash Pass, 24 hours | **Rp9.900** | 5 Live + 1 Upload | Rp9.831 | Rp6.552 | Rp3.279 (33%) |
| Live, monthly | **Rp19.900** | 15 Live a month | Rp19.761 | Rp15.030 | Rp4.731 (24%) |
| Pro, monthly | **Rp39.900** | 20 Live + 5 Upload a month | Rp39.621 | Rp27.750 | Rp11.871 (30%) |
| Pro, yearly | **Rp449.000** | 20 Live + 5 Upload a month, for 12 months | Rp445.857 | Rp333.000 | Rp112.857 (25%) |

- **Pro yearly** is about 2 months free compared with 12 × Rp39.900 = Rp478.800.
- **Rp399.000 was considered** for Pro yearly. It was dropped because its worst-case margin is only 16% (Rp63.207).
- **Price psychology from the lecturer feedback is kept:** one plan costs under Rp10.000, and every price ends in 900.

## 6. Break-even point

### Worst case (every user uses the full limit)

- **Paid users only:** 87 Pro monthly (Rp1.030.808 ÷ Rp11.871), or 218 Live monthly (Rp1.030.808 ÷ Rp4.731).
- **Including free users:** one Pro user covers at most 3,95 free users (Rp11.871 ÷ Rp3.006). The business needs about 20% of users to pay.

### Typical case (40% of the limit used, no retries, QRIS)

| User | Typical use | Cost | Margin |
|---|---|---|---|
| Flash Pass | 2 Live + 0,4 Upload | Rp2.621 | Rp7.210 (73%) |
| Live monthly | 6 Live | Rp6.012 | Rp13.749 (70%) |
| Pro monthly | 8 Live + 2 Upload | Rp11.100 | Rp28.521 (72%) |
| Pro yearly, per month | 8 Live + 2 Upload | Rp11.100 | Rp26.055 (70%); Rp445.857 ÷ 12 = Rp37.155 a month |
| Free | 1,5 Live | Rp1.503 a month | - |

- **Paid users only:** 37 Pro monthly or 75 Live monthly cover the fixed cost.
- **Including free users:** one Pro user covers about 19 free users, so about 5% of users need to pay.
- **At 10% paying users,** break-even is about 69 Pro users with 621 free users.

## 7. 12-month projection (illustrative)

Assumptions:
- Fixed cost of Rp1.030.808 a month.
- Typical use: a free user costs Rp1.503 a month.
- **Blended margin per paying user: Rp18.000 a month.** The equal-weight average of the four paid plans at typical use is (Rp7.210 + Rp13.749 + Rp28.521 + Rp26.055) ÷ 4 = Rp18.884. It is rounded down to Rp18.000 to stay conservative.
- **Campus (B2B) seats at Rp50.000 per student per year**, with about 85% margin, starting in Q3.
  - 200 seats bring in Rp10.000.000 **a year**, which is Rp833.333 a month or Rp708.333 a month in margin.
  - 500 seats bring in Rp25.000.000 a year, which is Rp2.083.333 a month or Rp1.770.833 a month in margin.
- Founder salaries and paid ads are not included.

| Quarter | Users | Margin per month | Cost per month (fixed cost + free users) | Net per month |
|---|---|---|---|---|
| Q1, beta | 200 free, 30 paid | Rp540.000 | Rp1.331.408 | **−Rp791.408** |
| Q2, growth | 500 free, 80 paid | Rp1.440.000 | Rp1.782.308 | **−Rp342.308** |
| Q3, first campus, 200 seats | 1.000 free, 160 paid | Rp3.588.333 | Rp2.533.808 | **+Rp1.054.525** |
| Q4, second campus, 500 seats in total | 1.500 free, 250 paid | Rp6.270.833 | Rp3.285.308 | **+Rp2.985.525** |
| **Year 1, operating total** | | | | **about +Rp8.719.000** |

The year-one total is three months of each quarter: 3 × (−Rp791.408 − Rp342.308 + Rp1.054.525 + Rp2.985.525). EchoCV loses money in the first half and turns positive once the first campus joins.

## 8. Action items

1. **Count retries toward the quota, or cap them.** Retries are what drive the worst case.
2. **Trim Gemini's thinking tokens**, at least on the Free plan. Thinking counts as output, the most expensive part of a session.
3. **Turn off virtual account payments for the Flash Pass.** The flat Rp4.440 fee takes 45% of the price.
4. **Before going closed-source, swap the four YOLO models:**
   - pose → MediaPipe Pose;
   - objects → MediaPipe Object Detector;
   - behaviour → rules on the landmarks;
   - clothing → a MobileNet classifier.

   This avoids an Ultralytics Enterprise licence, which one old, unconfirmed report puts at about Rp92 million a year. The training datasets with non-commercial licences are replaced at the same time.
