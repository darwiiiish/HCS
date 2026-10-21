Horses are prey animals, and prey animals hide pain. A horse that is hurting may simply stand quietly at the back of its stall, and by the time the pain is obvious it has often been there for a while. That is why vets have spent the last decade building better ways to *read* pain in horses, and why researchers are now teaching computers to do the same.

This article explains how pain shows in a horse's face and behaviour, what the pain scales vets use look for, what artificial intelligence can already recognise, and where the honest limits are.

## Why pain is hard to spot in horses

People tend to look for the dramatic signs: rolling, sweating, kicking at the belly. Those signs matter, but they are often late. Earlier, quieter signs are easy to miss:

- standing still for long periods, head low, less interested in surroundings
- shifting weight from leg to leg
- eating less, or leaving feed
- a tense, "worried" expression
- lying down more than usual, or not lying down at all

Two people looking at the same horse often disagree about whether it is in pain. Pain scales were developed to make those judgements more consistent.

## The Horse Grimace Scale: pain in the face

In 2014, a team led by Emanuela Dalla Costa published the **Horse Grimace Scale (HGS)**, built by filming 40 stallions before and after routine castration. Horses that had surgery showed clear changes in their faces eight hours later. The scale scores six "facial action units", each as not present, moderately present or obviously present:

1. **Stiffly backwards ears**
2. **Orbital tightening**: the eyelids partly closed
3. **Tension above the eye area**
4. **Prominent, strained chewing muscles**
5. **Mouth strained and pronounced chin**
6. **Strained nostrils and flattening of the profile**

Other tools take a similar approach: the Equine Pain Face, the Equine Utrecht University Scale for Facial Assessment of Pain (EQUUS-FAP), and composite scales that combine face, posture and behaviour.

## Pain in behaviour and posture

The face is only part of the picture. Behaviour-based tools catalogue what a horse in discomfort *does*:

- The **Equine Discomfort Ethogram** (Torcivia and McDonnell, 2021) lists behaviours seen in horses in pain or discomfort, with video examples: repeated lying down and getting up, rolling, pawing, looking at the flank, lying flat for long periods, difficulty rising.
- The **Ridden Horse Pain Ethogram**, developed by Sue Dyson, lists 24 behaviours seen under saddle, such as repeated head-tossing, a tilted head or an open mouth. A score of 8 or more is likely to mean musculoskeletal pain.

{{clip:repositioning}}

## What AI can recognise today

Computers are good at exactly what makes pain scales hard for people: looking at many frames, consistently, without getting tired or distracted.

- **Faces.** In a 2021 *PLOS ONE* study, Lencioni and colleagues trained neural networks on the ears, eyes and mouth of 7 horses filmed after castration, using the Horse Grimace Scale as the reference. Combining the three, the system separated "pain" from "no pain" with **88.3% accuracy**, and three pain levels with 75.8%.
- **Emotions beyond pain.** A 2024 *PLOS ONE* study by Feighelstein and colleagues recognised four emotional states (baseline, positive anticipation, disappointment and frustration) from video with **76% accuracy**.
- **Behaviour and posture.** Video models can already tell standing from lying with high precision over weeks of continuous footage, and track how a horse moves around its stall. Those are the building blocks for spotting the behaviour signs in the ethograms above.
- **Movement sensors.** Accelerometer leg boots, tested on 8 mares in a 2024 Belgian study, recognised the movement patterns of induced colic with **91.2% accuracy** against vets' assessments.

## The honest limits

The numbers are encouraging, but they come with caveats every owner should know.

- **Small studies.** Many studies use fewer than a dozen horses. A model that works on 7 horses in a clinic has not yet proved itself across thousands of horses, breeds and stables.
- **The face must be visible.** Facial models need a clear, fairly close view of the head. A camera mounted high in the corner of a stall, the best place for watching behaviour, rarely gets that view at night.
- **People disagree too.** Facial pain scales depend on trained observers, and one study found surprisingly low agreement between raters after short training. A model can only be as good as the labels it learned from.
- **Pain is not a diagnosis.** Even a perfect pain detector can't tell you *why* a horse hurts: colic, a hoof abscess and a sore back can look alike. That takes a vet.

## What this means for owners

You don't need AI to use what this research has taught. Learn the six features of the grimace scale and look at your horse's face when you check it. Know your horse's normal: how it usually stands, rests, eats and lies down. Changes from normal are often the first sign.

Where AI helps is in the hours you're not there. A system such as [HCS](/en) watches the stall camera through the night, recognises behaviours linked to discomfort (repeated rolling, going down and getting up, lying flat for a long time) and alerts you, with the clip, when they keep going. It doesn't diagnose pain; it makes sure you find out sooner. To learn more about how these systems work, read our guide to [AI horse monitoring](/en/blog/ai-horse-monitoring).

> If your horse shows signs of pain, especially rolling, sweating, a fast heart rate or repeated going down and getting up, call your vet. This article can help you recognise what you are seeing; it cannot tell you what is wrong.

## Sources

- Dalla Costa E et al., [Development of the Horse Grimace Scale (HGS) as a pain assessment tool in horses undergoing routine castration](https://doi.org/10.1371/journal.pone.0092281), *PLOS ONE* 2014;9(3):e92281
- Lencioni GC et al., [Pain assessment in horses using automatic facial expression recognition through deep learning-based modeling](https://doi.org/10.1371/journal.pone.0258672), *PLOS ONE* 2021;16(10):e0258672
- Feighelstein M et al., [Automated recognition of emotional states of horses from facial expressions](https://doi.org/10.1371/journal.pone.0302893), *PLOS ONE* 2024;19(7):e0302893
- Torcivia C, McDonnell S., [Equine Discomfort Ethogram](https://doi.org/10.3390/ani11020580), *Animals* 2021;11(2):580 (video clips, CC BY 4.0)
- Dyson S, Pollard D., [the Ridden Horse Pain Ethogram applied to eventing horses](https://doi.org/10.3390/ani12050590), *Animals* 2022;12(5):590
- Giannone C et al., [Monitoring horse behaviour with deep learning models](https://doi.org/10.1080/01652176.2026.2665442), *Veterinary Quarterly* 2026
- Equus, [Wearable colic detector shows promise](https://equusmagazine.com/diagnosis/wearable-colic-detectors-show-promise), on Eerdekens et al., *Equine Veterinary Journal* 2024
