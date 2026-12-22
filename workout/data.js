// Exercise library. Plain data, no logic.
// m: main muscle, s: helper muscles (count half), p: movement pattern, k: kit needed (all of it)
// t: kg | rep | sec, lo-hi: target range, u: done per side, r: 1-3 how good a default it is
// step: kg increment ("kb" = next bell owned), kg: first-time starting guess, next: harder versions, hard: only after earning it
const MUSCLES = ['chest', 'back', 'shoulders', 'core', 'legs', 'arms'];
const WEEK = { chest: 10, back: 8, shoulders: 6, core: 9, legs: 8, arms: 4 };
const FOCUS = { chest: 1.35, core: 1.25, back: 1.1, shoulders: 1.05, legs: 1.05, arms: .6 };
const KIT = {
  mat: 'Mat or soft floor', chair: 'Sturdy chair or bed edge', towel: 'Towel', bag: 'Loaded backpack',
  kb: 'Kettlebells', band: 'Resistance band', ball: 'Yoga ball', blocks: 'Yoga blocks',
  barbell: 'Barbell and rack', bench: 'Bench', db: 'Dumbbells', cable: 'Cable machine', machine: 'Weight machines',
  plate: 'Weight plate', pullup: 'Pull-up bar', trapbar: 'Trap bar'
};
const PLACES = {
  hotel: { name: 'Hotel', kit: ['chair', 'towel', 'bag', 'mat'], on: ['chair', 'towel'] },
  home: { name: 'Home', kit: ['kb', 'band', 'ball', 'blocks', 'mat', 'chair', 'towel'], on: ['kb', 'band', 'ball', 'blocks', 'mat', 'chair'] },
  gym: { name: 'Gym', kit: ['barbell', 'bench', 'db', 'cable', 'machine', 'plate', 'pullup', 'trapbar', 'kb', 'band', 'ball', 'mat'], on: ['barbell', 'bench', 'db', 'cable', 'machine', 'plate', 'pullup', 'kb', 'band', 'mat'] }
};
const LIB = [
  // chest
  { id: 'pu-inc', name: 'Incline push-up', m: 'chest', s: ['arms', 'shoulders'], p: 'push', k: ['chair'], t: 'rep', lo: 8, hi: 20, r: 1, next: ['pu'], cue: ['Hands on the bed edge or a chair against a wall', 'Body in one line, ribs down', 'Chest to the edge, elbows about 45°'] },
  { id: 'pu', name: 'Push-up', m: 'chest', s: ['arms', 'shoulders'], p: 'push', k: [], t: 'rep', lo: 8, hi: 20, r: 3, next: ['pu-dec', 'pu-slow', 'pu-clap'], cue: ['Hands just outside the shoulders', 'Squeeze glutes so the hips do not sag', 'Chest to a fist above the floor'] },
  { id: 'pu-close', name: 'Close-grip push-up', m: 'chest', s: ['arms'], p: 'push-close', k: [], t: 'rep', lo: 6, hi: 15, r: 2, next: ['pu-slow'], cue: ['Hands under the chest, thumbs nearly touching', 'Elbows brush the ribs'] },
  { id: 'pu-slow', name: 'Slow push-up, 3 seconds down', m: 'chest', s: ['arms', 'shoulders'], p: 'push', k: [], t: 'rep', lo: 6, hi: 14, r: 2, hard: 1, next: ['pu-dec', 'pu-arch'], cue: ['Count three on the way down', 'Pause just off the floor, then push'] },
  { id: 'pu-dec', name: 'Feet-raised push-up', m: 'chest', s: ['shoulders', 'arms'], p: 'push', k: ['chair'], t: 'rep', lo: 6, hi: 16, r: 2, hard: 1, next: ['pu-arch'], cue: ['Feet on the bed or chair', 'Keep the hips level with the shoulders'] },
  { id: 'pu-arch', name: 'Archer push-up', m: 'chest', s: ['arms', 'core'], p: 'push', k: [], t: 'rep', lo: 4, hi: 10, u: 1, r: 1, hard: 1, cue: ['Hands very wide', 'Lower towards one hand, other arm nearly straight'] },
  { id: 'pu-clap', name: 'Clap push-up', m: 'chest', s: ['arms', 'shoulders'], p: 'power', k: [], t: 'rep', lo: 3, hi: 10, r: 1, hard: 1, src: 'chest', cue: ['Push hard enough for the hands to leave the floor', 'Land with soft elbows', 'Stop when you lose height, not when you fail'] },
  { id: 'pu-block', name: 'Deep push-up on yoga blocks', m: 'chest', s: ['arms', 'shoulders'], p: 'push', k: ['blocks'], t: 'rep', lo: 6, hi: 16, r: 3, next: ['pu-dec'], cue: ['Blocks flat, just wider than the shoulders', 'Sink the chest between the blocks', 'Stop where the stretch is comfortable'] },
  { id: 'pu-ball', name: 'Push-up with feet on ball', m: 'chest', s: ['core', 'shoulders'], p: 'push', k: ['ball'], t: 'rep', lo: 6, hi: 14, r: 2, hard: 1, cue: ['Shins on the ball, hands under the shoulders', 'Do not let the ball drift'] },
  { id: 'kb-floor', name: 'Kettlebell floor press', m: 'chest', s: ['arms'], p: 'press', k: ['kb', 'mat'], t: 'kg', lo: 8, hi: 15, u: 1, r: 3, step: 'kb', kg: 12, cue: ['Lie on your back, knees bent', 'Lower until the elbow touches softly', 'Wrist straight, bell resting on the forearm'] },
  { id: 'band-press', name: 'Band chest press', m: 'chest', s: ['arms', 'shoulders'], p: 'press', k: ['band'], t: 'rep', lo: 10, hi: 25, r: 2, cue: ['Band around the upper back, ends in the hands', 'Press forward and slightly in', 'Shorten the band once it gets easy'] },
  { id: 'bb-bench', name: 'Barbell bench press', m: 'chest', s: ['arms', 'shoulders'], p: 'press', k: ['barbell', 'bench'], t: 'kg', lo: 6, hi: 10, r: 3, step: 2.5, kg: 30, src: 'chest', cue: ['Shoulder blades pinched, feet planted', 'Bar to the lower chest', 'Use the safety arms or a spotter for hard sets'] },
  { id: 'db-inc', name: 'Incline dumbbell press', m: 'chest', s: ['shoulders', 'arms'], p: 'press', k: ['db', 'bench'], t: 'kg', lo: 8, hi: 12, r: 3, step: 2, kg: 10, cue: ['Bench at about 30°', 'Weight shown is per hand', 'Lower to chest height, elbows 45°'] },
  { id: 'pecdeck', name: 'Pec deck fly', m: 'chest', s: [], p: 'fly', k: ['machine'], t: 'kg', lo: 10, hi: 15, r: 3, step: 5, kg: 25, src: 'chest', cue: ['Handles at chest height', 'Hug a barrel; soft elbows', 'Slow return, no clanking plates'] },
  { id: 'bb-pullover', name: 'Barbell pullover', m: 'chest', s: ['back', 'arms'], p: 'fly', k: ['barbell', 'bench'], t: 'kg', lo: 8, hi: 12, r: 1, step: 2.5, kg: 15, src: 'chest', cue: ['Start light: the bar travels over your face', 'Elbows slightly bent and fixed', 'Go back only as far as the ribs stay down'] },
  { id: 'cable-fly', name: 'Cable fly', m: 'chest', s: [], p: 'fly', k: ['cable'], t: 'kg', lo: 10, hi: 15, r: 2, step: 2.5, kg: 7.5, cue: ['Weight shown is per side', 'Step forward, slight lean', 'Hands meet in front of the chest'] },
  // back
  { id: 'towel-row', name: 'Seated towel row, pull hard', m: 'back', s: ['arms'], p: 'row', k: ['towel'], t: 'sec', lo: 15, hi: 40, r: 2, cue: ['Sit, loop the towel around both feet', 'Pull elbows back as hard as you can and hold', 'Sit tall and keep breathing'] },
  { id: 'rev-plank', name: 'Reverse plank', m: 'back', s: ['shoulders', 'legs'], p: 'bridge', k: [], t: 'sec', lo: 15, hi: 45, r: 1, cue: ['Hands under the shoulders, heels down', 'Lift the hips and open the chest'] },
  { id: 'ytw', name: 'Face-down Y, T, W raises', m: 'back', s: ['shoulders'], p: 'reardelt', k: ['mat'], t: 'rep', lo: 6, hi: 15, r: 1, cue: ['Lie face down, thumbs up', 'One Y, one T and one W is one rep'] },
  { id: 'bag-row', name: 'Backpack row', m: 'back', s: ['arms'], p: 'row', k: ['bag'], t: 'rep', lo: 10, hi: 25, r: 3, cue: ['Hinge forward, flat back', 'Pull the bag to the belly button', 'Pack more into it once it gets easy'] },
  { id: 'kb-row', name: 'Kettlebell row', m: 'back', s: ['arms'], p: 'row', k: ['kb'], t: 'kg', lo: 8, hi: 15, u: 1, r: 3, step: 'kb', kg: 12, cue: ['One hand braced on a thigh or chair', 'Pull to the hip, not the shoulder', 'No twisting'] },
  { id: 'band-row', name: 'Seated band row', m: 'back', s: ['arms'], p: 'row', k: ['band'], t: 'rep', lo: 10, hi: 25, r: 2, cue: ['Band around the feet, sit tall', 'Elbows back, squeeze for one second'] },
  { id: 'band-face', name: 'Low-to-high band face pull', m: 'back', s: ['shoulders'], p: 'reardelt', k: ['band'], t: 'rep', lo: 10, hi: 20, r: 2, src: 'traps', cue: ['Anchor the band low and secure', 'Pull up towards the forehead, elbows high and wide', 'Finish with the hands beside the ears'] },
  { id: 'cable-row', name: 'Seated cable row', m: 'back', s: ['arms'], p: 'row', k: ['cable'], t: 'kg', lo: 8, hi: 15, r: 3, step: 5, kg: 30, src: 'back', cue: ['Sit tall, do not rock', 'Handle to the belly button', 'Let the shoulder blades slide forward each rep'] },
  { id: 'pulldown', name: 'Wide lat pulldown', m: 'back', s: ['arms'], p: 'vpull', k: ['cable'], t: 'kg', lo: 8, hi: 15, r: 3, step: 5, kg: 35, src: 'back', cue: ['Slight lean back', 'Bar to the collarbone', 'Think elbows to back pockets'] },
  { id: 'half-row', name: 'Half-kneeling one-arm cable row', m: 'back', s: ['arms', 'core'], p: 'row', k: ['cable'], t: 'kg', lo: 8, hi: 15, u: 1, r: 1, step: 2.5, kg: 12.5, src: 'back', cue: ['Knee down on the pulling side', 'Reach forward, then drive the elbow to the hip', 'Hips stay square'] },
  { id: 'close-pd', name: 'Close-grip pulldown', m: 'back', s: ['arms'], p: 'vpull', k: ['cable'], t: 'kg', lo: 8, hi: 15, r: 2, step: 5, kg: 35, src: 'back', cue: ['Chest up to meet the handle', 'Full stretch at the top'] },
  { id: 'straight-pd', name: 'Straight-arm pulldown', m: 'back', s: ['core'], p: 'pullover', k: ['cable'], t: 'kg', lo: 10, hi: 15, r: 1, step: 2.5, kg: 15, src: 'back', cue: ['Hinge slightly, arms long', 'Sweep the bar to the thighs using the lats'] },
  { id: 'pullup', name: 'Pull-up', m: 'back', s: ['arms', 'core'], p: 'vpull', k: ['pullup'], t: 'rep', lo: 3, hi: 12, r: 1, hard: 1, cue: ['Start from a dead hang', 'Chin over the bar, no swinging'] },
  // shoulders
  { id: 'pike', name: 'Pike push-up', m: 'shoulders', s: ['arms', 'chest'], p: 'ohp', k: [], t: 'rep', lo: 5, hi: 14, r: 3, next: ['pike-el'], cue: ['Hips high, body in an upside-down V', 'Crown of the head towards the floor, just ahead of the hands'] },
  { id: 'pike-el', name: 'Feet-raised pike push-up', m: 'shoulders', s: ['arms', 'chest'], p: 'ohp', k: ['chair'], t: 'rep', lo: 4, hi: 12, r: 2, hard: 1, cue: ['Feet on the bed or chair, hips over the hands', 'Lower slowly'] },
  { id: 'kb-press', name: 'Kettlebell overhead press', m: 'shoulders', s: ['arms', 'core'], p: 'ohp', k: ['kb'], t: 'kg', lo: 5, hi: 12, u: 1, r: 3, step: 'kb', kg: 8, cue: ['Squeeze the glutes and ribs down', 'Press up and slightly back', 'Finish with the biceps by the ear'] },
  { id: 'band-lat', name: 'Band lateral raise', m: 'shoulders', s: [], p: 'lateral', k: ['band'], t: 'rep', lo: 10, hi: 25, r: 2, cue: ['Stand on the band', 'Raise to shoulder height, little fingers level'] },
  { id: 'db-press', name: 'Seated dumbbell press', m: 'shoulders', s: ['arms'], p: 'ohp', k: ['db'], t: 'kg', lo: 6, hi: 12, r: 3, step: 2, kg: 8, cue: ['Weight shown is per hand', 'Forearms vertical', 'Do not arch the lower back'] },
  { id: 'db-lat', name: 'Dumbbell lateral raise', m: 'shoulders', s: [], p: 'lateral', k: ['db'], t: 'kg', lo: 10, hi: 18, r: 3, step: 1, kg: 5, cue: ['Weight shown is per hand', 'Lead with the elbows', 'Stop at shoulder height'] },
  { id: 'trap-shrug', name: 'Trap bar shrug', m: 'shoulders', s: ['back'], p: 'shrug', k: ['trapbar'], t: 'kg', lo: 8, hi: 15, r: 1, step: 5, kg: 50, src: 'traps', cue: ['Stand tall, arms long', 'Shoulders straight up to the ears, no rolling', 'Hold one second at the top'] },
  { id: 'db-shrug', name: 'Dumbbell shrug', m: 'shoulders', s: ['back'], p: 'shrug', k: ['db'], t: 'kg', lo: 10, hi: 15, r: 1, step: 2, kg: 14, cue: ['Weight shown is per hand', 'Straight up, pause, slow down'] },
  // core
  { id: 'plank', name: 'High plank', m: 'core', s: ['shoulders'], p: 'brace', k: [], t: 'sec', lo: 20, hi: 60, r: 2, next: ['shoulder-tap'], cue: ['Hands under the shoulders', 'Squeeze glutes, tuck the hips slightly'] },
  { id: 'shoulder-tap', name: 'Plank shoulder tap', m: 'core', s: ['shoulders'], p: 'brace', k: [], t: 'rep', lo: 12, hi: 40, r: 3, cue: ['Feet wide', 'Tap without the hips rocking', 'Each tap is one rep'] },
  { id: 'side-plank', name: 'Side plank', m: 'core', s: ['shoulders'], p: 'side', k: [], t: 'sec', lo: 15, hi: 45, u: 1, r: 3, cue: ['Hand or forearm under the shoulder', 'Lift the hip; long line from head to heel'] },
  { id: 'climber', name: 'Mountain climber', m: 'core', s: ['shoulders', 'legs'], p: 'drive', k: [], t: 'rep', lo: 20, hi: 60, r: 2, cue: ['Shoulders over the hands', 'Drive the knee to the chest, hips low', 'Each knee drive is one rep'] },
  { id: 'deadbug', name: 'Dead bug', m: 'core', s: [], p: 'brace', k: ['mat'], t: 'rep', lo: 10, hi: 24, r: 2, next: ['hollow'], cue: ['Lower back pressed into the floor', 'Opposite arm and leg reach away slowly'] },
  { id: 'hollow', name: 'Hollow hold', m: 'core', s: [], p: 'brace', k: ['mat'], t: 'sec', lo: 15, hi: 45, r: 2, hard: 1, cue: ['Lower back glued to the floor', 'Bend the knees if the back lifts'] },
  { id: 'ball-pass', name: 'Yoga ball pass', m: 'core', s: [], p: 'legs-up', k: ['ball', 'mat'], t: 'rep', lo: 6, hi: 16, r: 3, cue: ['Pass the ball from hands to feet above you', 'Lower only as far as the back stays flat'] },
  { id: 'ball-roll', name: 'Yoga ball rollout', m: 'core', s: ['shoulders'], p: 'brace', k: ['ball', 'mat'], t: 'rep', lo: 6, hi: 16, r: 3, cue: ['Kneel, forearms on the ball', 'Roll forward with the ribs tucked', 'Stop before the back arches'] },
  { id: 'kb-carry', name: 'Kettlebell suitcase march', m: 'core', s: ['legs', 'arms'], p: 'side', k: ['kb'], t: 'kg', lo: 20, hi: 40, u: 1, r: 2, step: 'kb', kg: 12, cue: ['Bell in one hand, stand tall', 'March on the spot without leaning'] },
  { id: 'cable-chop', name: 'Cable anti-rotation press', m: 'core', s: [], p: 'side', k: ['cable'], t: 'kg', lo: 10, hi: 15, u: 1, r: 2, step: 2.5, kg: 7.5, cue: ['Stand side-on to the cable', 'Press the handle out and do not let it turn you'] },
  { id: 'pl-side', name: 'Side V-crunch with plate', m: 'core', s: [], p: 'side', k: ['plate', 'mat'], t: 'rep', lo: 10, hi: 35, u: 1, r: 2, src: 'abs', cue: ['Lean on one hand, plate in the other', 'Bring the straight leg and plate together', 'No plate? Use a light kettlebell or nothing'] },
  { id: 'pl-tuck', name: 'Tuck crunch with plate', m: 'core', s: [], p: 'crunch', k: ['plate', 'mat'], t: 'rep', lo: 12, hi: 40, r: 2, src: 'abs', cue: ['Knees in as the shoulders lift', 'Bring the plate over the shins, then lengthen out'] },
  { id: 'pl-toe', name: 'Single-leg toe reach with plate', m: 'core', s: [], p: 'crunch', k: ['plate', 'mat'], t: 'rep', lo: 8, hi: 25, u: 1, r: 2, src: 'abs', cue: ['One foot planted, the other leg kicks up', 'Reach the plate to the raised foot'] },
  { id: 'pl-climb', name: 'Mountain climber, hands on plate', m: 'core', s: ['shoulders', 'legs'], p: 'drive', k: ['plate'], t: 'rep', lo: 20, hi: 60, r: 2, src: 'abs', cue: ['Plate flat on the floor, hands on it', 'Shoulders stay over the plate', 'Each knee drive is one rep'] },
  { id: 'pl-legs', name: 'Leg raise, plate behind head', m: 'core', s: [], p: 'legs-up', k: ['plate', 'mat'], t: 'rep', lo: 8, hi: 30, r: 2, src: 'abs', cue: ['Hold the plate on the floor behind your head as an anchor', 'Raise straight legs to vertical and lift the hips', 'Bend the knees if the back arches'] },
  { id: 'pl-sit', name: 'Sit-up with plate reach', m: 'core', s: [], p: 'crunch', k: ['plate', 'mat'], t: 'rep', lo: 12, hi: 50, r: 2, src: 'abs', cue: ['Knees bent, plate held at arm’s length', 'Reach up and forward as you curl'] },
  { id: 'kn-heel', name: 'Kneeling twist to heel', m: 'core', s: [], p: 'side', k: ['mat'], t: 'rep', lo: 10, hi: 50, r: 1, src: 'oblique', cue: ['Tall kneeling, one hand by the head', 'Turn and reach the other hand back to the heel', 'Alternate sides; move slowly, no bouncing'] },
  { id: 'kn-side', name: 'Kneeling side reach', m: 'core', s: [], p: 'side', k: ['mat'], t: 'rep', lo: 10, hi: 50, r: 1, src: 'oblique', cue: ['One hand by the head, the other slides to the floor', 'Bend sideways, not forwards', 'Alternate sides'] },
  { id: 'kn-bend', name: 'Kneeling side bend, hands behind head', m: 'core', s: [], p: 'side', k: ['mat'], t: 'rep', lo: 10, hi: 50, r: 1, src: 'oblique', cue: ['Elbows wide', 'Elbow towards the hip, then the other side'] },
  { id: 'kn-wind', name: 'Kneeling windmill', m: 'core', s: ['shoulders'], p: 'side', k: ['mat'], t: 'rep', lo: 10, hi: 50, r: 1, src: 'oblique', cue: ['One arm to the ceiling, the other to the floor behind you', 'Eyes follow the lower hand', 'Alternate sides'] },
  { id: 'kn-sit', name: 'Kneeling sit-back', m: 'legs', s: ['core'], p: 'kneel', k: ['mat'], t: 'rep', lo: 10, hi: 50, r: 1, src: 'oblique', cue: ['Hands on the hips, tall kneeling', 'Sit back to the heels, squeeze the glutes to rise', 'Skip this one if your knees complain'] },
  // legs
  { id: 'squat', name: 'Slow bodyweight squat', m: 'legs', s: [], p: 'squat', k: [], t: 'rep', lo: 12, hi: 30, r: 1, next: ['split', 'bulgarian'], cue: ['Three seconds down', 'Whole foot stays on the floor'] },
  { id: 'split', name: 'Reverse lunge', m: 'legs', s: ['core'], p: 'lunge', k: [], t: 'rep', lo: 8, hi: 20, u: 1, r: 3, next: ['bulgarian'], cue: ['Step back, back knee hovers', 'Push through the front heel'] },
  { id: 'bulgarian', name: 'Rear-foot-raised split squat', m: 'legs', s: [], p: 'lunge', k: ['chair'], t: 'rep', lo: 6, hi: 16, u: 1, r: 2, hard: 1, next: ['bulg-slow'], cue: ['Back foot on the bed or chair', 'Drop straight down, front heel heavy'] },
  { id: 'bulg-slow', name: 'Slow split squat with pause', m: 'legs', s: [], p: 'lunge', k: ['chair'], t: 'rep', lo: 5, hi: 12, u: 1, r: 2, hard: 1, cue: ['Three seconds down, two-second pause', 'Then stand without bouncing'] },
  { id: 'sl-bridge', name: 'Single-leg hip thrust', m: 'legs', s: ['core'], p: 'hinge', k: ['chair'], t: 'rep', lo: 8, hi: 20, u: 1, r: 3, cue: ['Upper back on the bed edge or a chair against a wall', 'Drive through one heel, pause at the top'] },
  { id: 'wall-sit', name: 'Wall sit', m: 'legs', s: [], p: 'squat', k: [], t: 'sec', lo: 25, hi: 75, r: 2, cue: ['Thighs level, back flat on the wall', 'Hands off the legs'] },
  { id: 'calf', name: 'Single-leg calf raise', m: 'legs', s: [], p: 'calf', k: [], t: 'rep', lo: 10, hi: 25, u: 1, r: 1, cue: ['Fingertips on a wall', 'Pause at the top, slow down'] },
  { id: 'kb-goblet', name: 'Kettlebell goblet squat', m: 'legs', s: ['core'], p: 'squat', k: ['kb'], t: 'kg', lo: 8, hi: 15, r: 3, step: 'kb', kg: 12, cue: ['Hold the bell at the chest', 'Elbows inside the knees at the bottom'] },
  { id: 'kb-swing', name: 'Kettlebell swing', m: 'legs', s: ['back', 'core'], p: 'hinge', k: ['kb'], t: 'kg', lo: 12, hi: 20, r: 2, step: 'kb', kg: 12, cue: ['Hinge, do not squat', 'Snap the hips; arms are just ropes', 'Stop the set if your lower back takes over'] },
  { id: 'kb-rdl', name: 'Kettlebell Romanian deadlift', m: 'legs', s: ['back'], p: 'hinge', k: ['kb'], t: 'kg', lo: 8, hi: 15, r: 3, step: 'kb', kg: 16, cue: ['Push the hips back, soft knees', 'Bell slides close to the legs'] },
  { id: 'ball-curl', name: 'Yoga ball hamstring curl', m: 'legs', s: ['core'], p: 'hinge', k: ['ball', 'mat'], t: 'rep', lo: 8, hi: 20, r: 2, cue: ['Heels on the ball, hips up', 'Pull the ball in without dropping the hips'] },
  { id: 'bb-squat', name: 'Barbell back squat', m: 'legs', s: ['core'], p: 'squat', k: ['barbell'], t: 'kg', lo: 5, hi: 10, r: 3, step: 2.5, kg: 40, cue: ['Brace before every rep', 'Knees track over the toes', 'Set the safety bars'] },
  { id: 'bb-dead', name: 'Barbell deadlift', m: 'legs', s: ['back', 'core'], p: 'hinge', k: ['barbell'], t: 'kg', lo: 4, hi: 8, r: 3, step: 5, kg: 50, src: 'deadlift', cue: ['Feet hip-width, bar over mid-foot', 'Hinge the hips back', 'Hands just outside the shins', 'Armpits over the bar', 'Push into the floor and stand tall', 'Start the way down with the hinge'] },
  { id: 'legpress', name: 'Leg press', m: 'legs', s: [], p: 'squat', k: ['machine'], t: 'kg', lo: 8, hi: 15, r: 2, step: 5, kg: 60, cue: ['Lower back stays on the pad', 'Do not lock the knees'] },
  { id: 'legcurl', name: 'Leg curl machine', m: 'legs', s: [], p: 'curl-leg', k: ['machine'], t: 'kg', lo: 8, hi: 15, r: 2, step: 5, kg: 25, cue: ['Hips down on the pad', 'Slow return'] },
  // arms
  { id: 'dip', name: 'Chair dip', m: 'arms', s: ['chest', 'shoulders'], p: 'tri', k: ['chair'], t: 'rep', lo: 8, hi: 20, r: 2, cue: ['Chair against a wall', 'Hips close to the edge', 'Stop at 90°; skip if the shoulders pinch'] },
  { id: 'towel-curl', name: 'Towel curl against your foot', m: 'arms', s: [], p: 'bi', k: ['towel'], t: 'sec', lo: 15, hi: 35, u: 1, r: 1, cue: ['Loop the towel under one foot', 'Curl up while the leg pushes down'] },
  { id: 'band-curl', name: 'Band curl', m: 'arms', s: [], p: 'bi', k: ['band'], t: 'rep', lo: 10, hi: 25, r: 2, cue: ['Stand on the band', 'Elbows stay by the ribs'] },
  { id: 'kb-tri', name: 'Kettlebell overhead extension', m: 'arms', s: [], p: 'tri', k: ['kb'], t: 'kg', lo: 8, hi: 15, r: 1, step: 'kb', kg: 8, cue: ['Hold the bell by the horns', 'Elbows point forward'] },
  { id: 'db-curl', name: 'Dumbbell curl', m: 'arms', s: [], p: 'bi', k: ['db'], t: 'kg', lo: 8, hi: 12, r: 2, step: 1, kg: 8, cue: ['Weight shown is per hand', 'No swinging'] },
  { id: 'rope-tri', name: 'Cable triceps pushdown', m: 'arms', s: [], p: 'tri', k: ['cable'], t: 'kg', lo: 10, hi: 15, r: 2, step: 2.5, kg: 12.5, cue: ['Elbows pinned to the ribs', 'Straighten fully'] },
  // cardio circuit from the saved post
  { id: 'c-jack', name: 'Jumping jack', m: 'cardio', s: ['legs'], p: 'c1', k: [], t: 'sec', lo: 30, hi: 60, r: 1, src: 'cardio', cue: ['Light feet', 'Step out instead of jumping if there is a room below you'] },
  { id: 'c-butt', name: 'Butt kick', m: 'cardio', s: ['legs'], p: 'c2', k: [], t: 'sec', lo: 30, hi: 60, r: 1, src: 'cardio', cue: ['Heels to the glutes', 'Stay on the balls of the feet'] },
  { id: 'c-cross', name: 'Cross-arm jack', m: 'cardio', s: ['shoulders'], p: 'c3', k: [], t: 'sec', lo: 30, hi: 60, r: 1, src: 'cardio', cue: ['Arms swing wide, then cross in front', 'Swap the top arm each time'] },
  { id: 'c-knee', name: 'High knees', m: 'cardio', s: ['legs', 'core'], p: 'c4', k: [], t: 'sec', lo: 30, hi: 60, r: 1, src: 'cardio', cue: ['Knees to hip height', 'Drive with the arms'] },
  { id: 'c-twist', name: 'Standing elbow to knee', m: 'cardio', s: ['core'], p: 'c5', k: [], t: 'sec', lo: 30, hi: 60, r: 1, src: 'cardio', cue: ['Hands by the head', 'Turn so opposite elbow and knee meet'] },
  { id: 'c-clap', name: 'High knee with hands down', m: 'cardio', s: ['core'], p: 'c6', k: [], t: 'sec', lo: 30, hi: 60, r: 1, src: 'cardio', cue: ['Lift the knee as both hands come down past it', 'Stay tall'] }
];
// Routines made from the posts you saved.
const SAVED = [
  { id: 'sv-abs', name: 'Plate abs', by: 'jasonkalambay', sets: 1, ex: ['pl-side', 'pl-tuck', 'pl-toe', 'pl-climb', 'pl-legs', 'pl-sit'], note: 'The post does 35, 40, 25, 60, 30 and 50 reps. You start near a third of that and build up.' },
  { id: 'sv-chest', name: 'Chest sculpt', by: 'coachtaher.app', sets: 3, ex: ['bb-bench', 'pu-clap', 'bb-pullover', 'pecdeck'], note: 'Do the clap push-ups while fresh. Swap them for normal push-ups if you cannot get airborne.' },
  { id: 'sv-back', name: 'Cable back', by: 'betterme.men', sets: 2, ex: ['cable-row', 'pulldown', 'half-row', 'close-pd', 'straight-pd'], note: 'Posted as 2 sets of 15. The ad repeats some moves, so this keeps the five different ones.' },
  { id: 'sv-traps', name: 'Upper traps', by: 'backpaintipsfast', sets: 3, ex: ['band-face', 'trap-shrug'], note: 'Only two of the post’s slides were in your screenshots. Add the rest with Edit a copy.' },
  { id: 'sv-dead', name: 'Deadlift practice', by: 'blackfoxgains', sets: 3, ex: ['bb-dead', 'kb-rdl', 'plank'], note: 'The six-point checklist shows as cues on the deadlift. The other two moves are my additions.' },
  { id: 'sv-obl', name: 'Kneeling obliques', by: 'Ajit Sharma', sets: 1, ex: ['kn-heel', 'kn-side', 'kn-bend', 'kn-wind', 'kn-sit'], note: 'Posted as 50 of each. Good for the obliques, but it will not burn fat from your sides: no exercise picks where fat comes off.' },
  { id: 'sv-cardio', name: 'Standing cardio', by: 'mrrobinboss', sets: 5, circuit: 1, ex: ['c-jack', 'c-butt', 'c-cross', 'c-knee', 'c-twist', 'c-clap'], note: '30 seconds each, 5 rounds. No floor work, so it suits a hotel room. Moves are named from one still, so check them against the video.' }
];
