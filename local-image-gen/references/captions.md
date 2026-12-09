# Writing captions for H3-Image

H3-Image was trained on long English captions of the whole image and samples in six fixed steps
with no negative prompt, so the caption is the only control there is. MiniMax ships a separate
27B "prompt expander" for this job; here you are the expander. A short request such as "a cat on a
windowsill" gives a flat, generic picture; the same idea written as below gives a finished one.

## The recipe: one English paragraph, in this order

1. **Kind and medium.** "A realistic photograph of...", "A flat vector poster...", "A watercolor
   illustration...", "A product render on a seamless backdrop...". Decide first whether the
   picture is a *scene* (photo, painting) or a *communication artifact* (poster, card, infographic,
   UI, packaging, cover, sign-heavy layout): artifacts need a planned layout, scenes need camera and
   light.
2. **Main subject, exactly.** Identity, count, size relative to the frame, pose, what it touches or
   holds, which hand. Keep every hard fact from the request: named things, numbers, colours,
   left/right order, style. Do not add extra main figures; background people are small and
   secondary.
3. **Placement in the frame.** Screen-left / centre / screen-right, foreground / background, how
   much of the frame it fills. For a figure in motion, say which way the body faces relative to the
   camera (front, back, left profile, three-quarter) and which way it moves; a pose described only
   relative to another object ("facing the door") comes out wrong.
4. **Setting.** The concrete place and the objects that make it recognisable (for Almaty: snowy
   Tian Shan peaks behind the street, not "mountains").
5. **Lettering, if any** (see below).
6. **Light, lens and atmosphere** as visible cues: "soft morning light from the left, long shadows
   on the table", "50 mm lens at eye level, shallow depth of field", "light snow falling". Replace
   mood words ("cozy", "epic", "beautiful") with what makes them visible.
7. **Materials and details** that carry realism: glaze, wood grain, knit texture, condensation on
   glass, fabric folds.

Length: 120 to 250 words for a scene; communication artifacts may run longer because every block
of the layout needs its own content. One paragraph, no lists, no headings, no quotes around the
whole thing. Use the user's language only inside quoted lettering; everything else is English.

## Communication artifacts: map the layout first

Before writing, split the canvas in reading order: header, subtitle, hero visual, side panels,
cards, chart area, footer. For every block give its position, its exact visible text, what it
shows, and its style. "Icons", "details" or "supporting graphics" with no content become noise.
Charts need a title, axis labels, units, legend entries and values placed consistently. Flowcharts
work best as a few large numbered nodes with thick, non-crossing arrows.

## Lettering

- Put every piece of visible text in double quotes, exactly as it must read, and say where it sits,
  how large, in what colour and type: `a wooden sign above the door with the words "Кофейня Утро"
  in large white sans-serif capitals`.
- Keep it short: one or two words per line, few lines. Long text, small text and many labels
  degrade first.
- Non-Latin scripts are unreliable. In tests on Cyrillic shop signs every build got about half of
  the signs right; the typical errors are single letters swapped for a similar shape ("ф" drawn
  as "р", "т", "л" or "ɵ"; "т" drawn as "п": "Аппека"). A plain upright sans-serif seems safer than
  script or italic lettering, where a malformed letter also hides better.
- So: render 3 seeds for any picture with non-Latin lettering, check each sign letter by letter in
  a full-resolution crop, and keep the correct one. If none is right, say so and offer more seeds,
  or a version without text for the user to letter in an editor.

## Aspect ratio

Decide it before you write the details, from the strongest evidence:

1. An explicit size or ratio from the user.
2. The deliverable: a Telegram or Instagram feed post 4:5 or 1:1; a story or phone wallpaper 9:16;
   a slide, header or YouTube cover 16:9; a banner or panorama 21:9; a poster or book cover 2:3 or
   3:4; an avatar, icon or logo 1:1.
3. The main subject: tall subjects and full-body figures vertical (3:4, 2:3); side-by-side groups,
   lateral motion and wide landscapes horizontal (3:2, 16:9); a single centred object 1:1 or 4:5.
4. If nothing points either way, 1:1 or a mild 4:5 / 5:4. Words like "cinematic" or
   "photorealistic" are not an orientation.

Stories and phone wallpapers have app chrome over the top ~10 % and the bottom ~15 %: place
lettering and faces inside the middle band and say so in the caption ("the title sits in the upper
third, well below the top edge").

Default size is 4 MP (`--mp 4`, 2048x2048 at 1:1). The model is happiest at 4 to 16 MP; 16 MP
takes about five times longer and is worth it only for print or heavy cropping.

## Editing with reference images

Pass the images with `-i` in order; refer to them as `<Picture 1>`, `<Picture 2>`. Write the
caption in three parts, as one paragraph:

1. **Name what is reused.** "The fluffy ginger cat on the cream knitted blanket in <Picture 1> is
   <Subject 1>. The windowsill with the potted plant, the steaming mug and the snowy forest behind
   the glass in <Picture 1> is <Subject 2>."
2. **One sentence on the target and one clause per Subject.** "The target image shows the same
   cozy windowsill scene with the cat now black. <Subject 1> is partially preserved: its curled
   sleeping pose, size and position stay, its fur colour changes to deep black. <Subject 2> is
   fully preserved."
3. **Only the changed or new content, in full detail.** "The black fur keeps its thick, fluffy
   texture; warm window light makes a thin golden rim along the back, ears and tail; the pink
   inner ears and pale whiskers stay visible against the dark coat."

Do not re-describe what is preserved; that invites the model to redraw it. For a property taken
from another picture (a colour, a style), name the property and the object it goes onto.
Edits keep the reference's aspect ratio unless the request changes the canvas; pass
`--size` equal to the reference's size, rounded to multiples of 32.

## Example

Request (in Russian): a picture for a post, the sign of the coffee shop "Утро" in Almaty in winter.
Deliverable is a Telegram feed post, so 4:5; the sign is the subject.

> A realistic street photograph of a small corner coffee shop in Almaty on a winter evening at
> dusk. The storefront fills the centre of the frame, seen straight on from across a snowy
> sidewalk at eye level with a 35 mm lens. Above the glass door hangs a dark wooden sign with the
> words "Кофейня Утро" in large, upright white sans-serif letters, evenly spaced and fully
> legible, the only text in the picture. Warm yellow light from inside spills through two tall
> windows onto fresh snow; inside, a wooden counter, an espresso machine and two people at a small
> table are softly visible. Two passers-by in dark winter coats walk past at the right edge, small
> in the frame. Behind the low buildings the snow-covered Tian Shan peaks catch the last pink light
> under a deep blue sky. Light snow is falling; the snow on the sign's top edge and on the window
> ledges is crisp and textured, the brick wall shows frost in its joints.
