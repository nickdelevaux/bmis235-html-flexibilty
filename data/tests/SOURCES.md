# Mobility test sources

How each test in `mobility_tests.json` was checked against its source. Checked 2026-12-14.

## Knee-to-wall

- **Source:** Konor MM, Morton S, Eckerson JM, Grindstaff TL (2012). *Reliability of three measures of ankle dorsiflexion range of motion.* International Journal of Sports Physical Therapy 7(3), 279–287. Free full text: https://pmc.ncbi.nlm.nih.gov/articles/PMC3362988/
- **Checked against:** the full-text PDF, Methods ("Weight-Bearing Lunge"), Results, Table 3 and Limitations. PMC itself blocks automated access, so the PDF was uploaded instead.
- **Population:** 20 healthy adults aged 20–34 (7 men, 13 women), with no lower-limb injury in the past six months. One novice rater, trained for about 3 hours, measured everyone.

**Changed to match the source**

| Detail | Was | Now | Source says |
|---|---|---|---|
| Position | Half-kneel facing the wall | Standing lunge facing the wall | "performed in a standing position" |
| Balance | not stated | Two fingers of each hand on the wall | "allowing contact with the wall using two fingers from each hand" |
| Footwear | not stated | Barefoot | "All testing was completed with the participant barefoot." |
| Start point | not stated | Big toe 10 cm from the wall | "the great toe 10 cm away from the wall" |
| Knee alignment | "Knee caving in" listed as a mistake | Knee in line with the second toe | "directing their knees toward the wall (in line with the second toe)" |
| Search | "Slide the foot back" | Back 1 cm at a time, or closer 1 cm at a time if the knee can't touch at 10 cm, then fine-tune | "progressed away from the wall 1 cm at a time"; "move his or her foot forward toward the wall 1 cm at a time"; "progressed in smaller increments" |
| Precision | Nearest cm | Nearest 0.1 cm (the app's input steps by 0.1) | "to the nearest 0.1 cm" |
| Trials | Best of 3 | 3 practice, then the average of 3 tests | "three practice trials per limb and completed three test trials per limb, with the average of each side" |
| Common mistake | Heel lift or knee caving in | Heel lifting; film it or have a partner watch | "Heel contact with the ground was monitored by the rater by lightly placing their fingers on the heel … while also visually examining the heel" |

**Measurement error**
- **The source's figures:** for the tape-measure method, the minimal detectable change (MDC) was 1.5 cm on the right and 1.1 cm on the left (Table 3).
- **What the app does:** it uses 1.5 cm for both sides, the more cautious figure. A change since the first week that's under 1.5 cm is shown in grey, with the note "Within measurement error, may not be a real change."

**Our variation, not in the source**
- **Measuring yourself:** in the study a rater watched the heel and read the tape, while our users measure themselves. The source's error figures assume a rater, so self-measurement is probably less precise. The app's source note says so, and the common-mistakes line suggests filming the heel or having a partner watch.
- **Limits of the study:** the authors say the results can't be generalised "to individuals outside of this age range or to individuals with joint pathology."

## Back-saver sit-and-reach

- **Source:** López-Miñarro PA, Sáinz de Baranda Andújar P, Rodríguez-García PL (2009). *A comparison of the sit-and-reach test and the back-saver sit-and-reach test in university students.* Journal of Sports Science and Medicine 8, 116–122. https://www.jssm.org/jssm-08-116.xml-Fulltext
- **Population:** 143 university students (mean age about 23).

**Changed to match the source**

| Detail | Was | Now | Source says |
|---|---|---|---|
| Trials | Best of 3 | Average of 3 | "three trials … the average of each test was used" |
| Warm-up | "Warm up first" | About 5 min of hamstring and lower-back stretches | "standardized static stretching exercises for 5 min on the lower back and hamstring muscles" |
| Hands | "One hand on top of the other" | Right hand over left | "They placed the right hand over the left" |
| Precision | not stated | Nearest 0.5 cm | "recorded in centimeters to the nearest 0.5 cm" |
| Shoes | not stated | Shoes off | "the subjects were asked to remove their shoes" |
| Body area | Hamstrings and lower back | Hamstrings | "There is little research evidence that any kind of SR adequately measures low-back flexibility." |

**Removed because the source doesn't support it**

- **"Hold for 2 seconds":** not in the paper. The paper says the test followed the FITNESSGRAM manual, but it doesn't describe a hold.
- **"Don't bounce":** not stated. The paper only says to reach "slowly", so the mistake now reads "lunging forward instead of reaching slowly".

**Kept as our simplifications**

- **The box:** the study used a sit-and-reach box with the ruler set to 23 cm at the foot line. We use any box or step with 0 at the foot. The sign is the same: "Reaches short of the toes were recorded as negative".
- **The bent leg:** the study set it at "knee and hip at 90° and 45°". We say "bend the other knee, foot flat on the floor".

**About the validity note:** "less valid than the standard sit-and-reach" overstates the paper.
- It found the standard test's correlation "slightly (but no significant) higher", and states "There was no difference in concurrent validity between the two tests."
- The authors still prefer the standard test, and say that if the back-saver is used, "we recommend interpreting the results with caution, because its concurrent validity is weak to moderate, especially in men."
- Validity against a straight-leg raise was r = 0.66–0.76 in women and 0.51–0.59 in men.

The app note is worded to match this.

## Back scratch

- **Source:** Topend Sports, *Back Scratch Test*. https://www.topendsports.com/testing/tests/back-scratch.htm. This is a secondary source. It cites Rikli & Jones (1999, 2013) and Jones & Rikli (2002).
- **Population:** "specifically designed for adults aged 60 and older". Norms cover ages 60–94, in inches.

**Changed to match the source**

| Detail | Was | Now | Source says |
|---|---|---|---|
| Practice | not stated | Practise twice first | "Practice two times, and then test two times." |
| Top hand | "Palm facing your back" | Palm on your back, fingers down, down the middle of the back | "your palm touching your body and the fingers directed downwards" |
| Bottom hand | "Palm facing out" | Palm out, fingers up, reach as far as possible | "palm facing outward and fingers upward and reach up as far as possible" |
| Effort | "Without straining" | Reach as far as you can, stop if it hurts | "reach as far as possible"; "Stop the test if the subject experiences pain." |
| Measuring | Self | A helper aligns the fingers and measures | "An assistant is required to direct the subject so that the fingers are aligned, and to measure" |
| Precision | not stated | Nearest cm | "Record the best score to the nearest centimeter" |
| Common mistake | Recording the wrong side | Forcing the reach; stop if it hurts | "Don't force the movement"; "Stop immediately if you experience pain" |

**About the "testing both sides is our variation" note:** this isn't quite right.
- The page says the test "is typically performed on both sides, and you should record your best score".
- So both sides are tested. **The variation is recording left and right as separate scores**, where the protocol keeps a single best. The app note says this.

**Our convention, not from the source:** the side is the arm reaching over the shoulder. The source doesn't name the sides.
