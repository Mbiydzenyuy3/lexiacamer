# Design rules

Every new or changed screen is checked against these in its storybook mock-up,
before it is built. From a video the owner chose ("10 design tips for better
UI/UX", Leo Hartman) and the UI UX Pro Max checklist, fitted to this app:
children aged 10 and up, cheap Android phones, weak or no internet.

## Must pass
1. **Instant.** Something visible changes within 400 ms of every tap (Doherty), even offline. Never wait for the server to show it.
2. **Big enough.** Everything tappable is at least 44 x 44 px, 8 px apart. What is used most is biggest and nearest the thumb (Fitts, frequency of use).
3. **Few choices.** One main action per screen. More than about 7 choices: group them (Hick). A letter grid is the exception.
4. **Readable.** Text at least 12 px, body 16 px. Contrast at least 4.5:1. Nothing relies on colour alone.
5. **Forgiving.** Anything that deletes or gives something up asks first in `ConfirmWindow`. Say what went wrong next to where it happened, and keep what was typed.
6. **Honest.** Never say something worked before it did.
7. **Calm on request.** All motion stops under "reduce motion".

## Use when it helps
- **Pulse to confirm:** a short pulse on the thing that changed (a star earned, a sticker unlocked).
- **Expand the same element:** a card grows into its detail, so the child sees where it came from.
- **Stage the focus:** dim everything except the one thing to look at.
- **Reveal with a mask** or a plain fade for a picture that was hidden.

## Avoid here
- **Blurred icon swaps and rubber-band edges.** Blur is slow on cheap phones, and Android already has its own edge effect. A plain fade does the job.
- Motion that only decorates. Animate position, size by transform, and opacity only.
- Emoji as icons.
