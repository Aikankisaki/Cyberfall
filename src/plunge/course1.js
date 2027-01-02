// Level 1. K: the tools from level.js. Numbers and order: see CLAUDE.md before changing any.
import { H } from './rules.js';
export const course1 = K => {
  const { downhill, shaft, well, glide, cp, rest } = K;
  // ======== 1. the first roof, and the first plunge
  K.f = -40; const A = downhill(0, [{ len: 130, down: 3, w: [18, 16] }, { len: 136.5, down: 5, w: [16, 13] }, { gap: 45.5, drop: 4, low: 0.15, walls: [[1, -6, 45, 4.4]], way: [[1, 0.22]] }, { len: 62, down: 6, w: [13, 12.5] }, { gap: 50, drop: 5, low: 0, walls: [[-1, -6, 40, 4.4], [1, 45.5, 57, 11, 10]], way: [[-1, 0.22], [1]] }, { len: 70, down: 8, w: [12.5, 12] }, { len: 16, down: 10, w: [12, 11.8] }, { len: 40, down: 12, w: [11.8, 11.5] }],
    r => { r.gate(88, -11, -1); r.gate(117, -15, -5); r.over(148); r.post(196, -12, -2.5, 14); r.rib(1, 310); r.rib(-1, 414); r.post(492, 1, 7); },
    [[0, 0], [60, 0], [88, -6], [117, -9.5], [126, -9], [148, -1.5], [196, 2.5], [240, 3], [266, 1.5], [312, 1], [344, -1.5], [374, -1.5], [424, 0], [470, -3], [492, -4], [520, -1], [550, 0]], 0, 50);
  rest('start', A, 42, 0, 50); rest('before the first hole', A, 156, 4, 55); rest('before the wide hole', A, 316, 1, 58);
  shaft(1130, 66, [
    [122, r => { r.pipeX(-9, 3); r.pipeF(12, 3); r.ledge('N', -5, 22, 18); }],
    [174, r => { r.ledge('E', 0, 18, 62); r.ledge('E', 8, 22, 23); r.carsX(20, -16, 24); }],
    [226, r => { r.slotF(-9, 11, 13); r.ledge('S', -1, 13, 25); }],
    [278, r => { r.slotX(-1, 11, 12); r.ledge('W', 13, 19, 23); }],
    [330, r => { r.ledge('E', 0, 23, 62); r.ledge('S', -18, 24, 22); r.carsX(20, -16, 24); }],
    [382, r => { r.ledge('W', 0, 22, 62); r.blade('S', 6, 15, 12); }],
    [434, r => { r.slotX(2, 12, 12); r.ledge('N', 2, 18, 18); }],
    [486, r => { r.ledge('E', 0, 18, 62); r.ledge('N', -7, 17, 26); r.carsX(20, -16, 24); }],
    [538, r => { r.ledge('S', 0, 30, 62); r.ledge('W', 4, 23, 26); }],
    [590, r => { r.along(9, 15); r.ledge('E', 5, 19, 26); }],
    [642, r => { r.slotX(2, 11, 12); r.blade('N', -15, 14, 12); }],
    [694, r => { r.ledge('W', 0, 22, 62); r.ledge('S', -6, 24, 17); }],
    [746, r => { r.across(1, 10); r.ledge('E', -14, 23, 21); }],
    [798, r => { r.ledge('E', 0, 27, 62); r.ledge('W', -13, 24, 22); }],
    [850, r => { r.slotX(3, 11, 11); r.ledge('N', -3, 14, 20); r.ledge('S', -13, 24, 25); }],
    [902, r => { r.ledge('S', 0, 22, 62); r.ledge('W', -4, 18, 17); }],
    [954, r => { r.slotF(4, 11, 9); r.ledge('W', 15, 17, 18); }],
  ], [[70, 4.0, 4.0], [122, 1.8, -1.8], [174, -3.3, -0.1], [226, -9.6, 1.8], [278, -8.2, -2.7], [330, -3.6, -4.3], [382, 2.8, -4.9], [434, 6.4, -0.6], [486, 2.7, 2.9], [538, 2.8, 7.7], [590, -2.7, 8.1], [642, -3.2, 2.1], [694, 1.7, 3.9], [746, -1.4, 9.6], [798, -7.8, 8.7], [850, -8.4, 2.9], [902, -1.8, 3.4], [954, 1.8, -0.2], [1028, 0, 3]], 0, '14E');
  cp('the first plunge', K.f - H + 2, -9, K.y + 1062, 72); cp('the first plunge, 184 m down', K.f - H - 2, 12, K.y + 946, 95); cp('the first plunge, 340 m down', K.f - H + 6, 0, K.y + 790, 95); cp('the first plunge, 456 m down', K.f - H + 6, 0, K.y + 674, 95); cp('the first plunge, 548 m down', K.f - H + 2, 0, K.y + 582, 95); cp('the first plunge, 704 m down', K.f - H + 10, -6, K.y + 426, 95); cp('the first plunge, 860 m down', K.f - H - 2, 0, K.y + 270, 95); cp('before the first gap', K.f - H - 6, -9, K.y + 166, 95);
  glide(262, 66, 16, 39, 42.8, [ // you are 40% faster here than in the other glides, so the same obstacles stand 40% further apart
    [70, r => { r.above(10, -27, -5); r.below(-4, -1, 27); r.bar(-1, 8, 27); r.post(3, 3); }],
    [112, r => { r.above(6, 7, 27); r.below(-10); r.post(-12, 3); r.bar(-7, -27, -1); }],
    [154, r => { r.above(7.6, -27, 2); r.below(-1.4, -27, 1); r.post(-15, 8); r.bar(6.3, -27, -3); }],
    [196, r => { r.above(10, -6, 27); r.below(-7, -8, 27); r.post(17, 6); r.post(7, 4); }],
    [238, r => { r.above(11); r.below(-9); r.post(-12, 7); }],
  ], [[0, 0, 0], [40, 0, 0], [70, -4, 1], [112, 2, 3], [154, 5, 2.5], [196, -1, 2.5], [238, -1, 2.5], [262, 0, 0]], { v: 72, sky: 60, auto: 134, side: 1 });
  // ======== 2. the second roof, and a longer plunge
  const B = downhill(3, [{ len: 129, down: 6, w: [30, 13] }, { gap: 21, drop: 4, low: -0.35 }, { len: 94, down: 8, w: [12.5, 11] }, { gap: 52, drop: 5, low: 0, walls: [[1, -6, 42, 4.4], [-1, 42, 59, 11, 10]], way: [[1, 0.25], [-1]] }, { len: 84, down: 10, w: [10.5, 10] }, { len: 10, down: 15, w: [10, 9.8] }, { len: 10, down: 20, w: [9.8, 9.5] }, { len: 54, down: 25, w: [9.5, 9] }],
    r => { r.over(102); r.post(211, -2, 5); r.rib(1, 286); r.gate(369, -7, 2); r.post(417, -9.4, -5, 17); r.post(434, 5, 9.2, 17); }, // the beam comes first: anything behind one is hidden by it. The two stacks on the way to the leap are tall, so you see them over the crest
    [[0, 0], [60, 0], [102, 0], [124, -1], [158, -5], [211, -6.8], [234, 0], [248, 2.5], [296, 0], [332, -2], [369, -2.5], [400, 0], [454, 0]]);
  rest('second roof', B, 34, 0, 72); rest('before the wall jump', B, 172, -6.8, 72); rest('before the sprint', B, 314, -2.5, 72);
  const S2 = well(1580, 94, { w: 40, h: 38, rows: [ // the wide half: four buildings hang in it. Each one leaves another side open, a quarter turn further, so that a corner of the next way is always in view
    [[150, 215, -40, 6, -38, 38], [95, 215, -40, -2, 12, 38]], // the first has a tower that you see from the roof
    [[312, 376, -20, 40, -10, 38]],
    [[474, 536, -8, 40, -38, 38]],
    [[636, 700, -40, 20, -38, 4]],
  ] }, { d: 800, thick: 26, F: 8, half: 13 }, { w: 14, h: 14, hidden: '10N 10E 4N 6N 8N 7W 8E', rows: [ // the narrow half: small things, 42 m apart
    [888, r => { r.slotX(0, 10, 8); r.ledge('E', -3, 14, 9); }],
    [933, r => { r.along(0, 8); r.ledge('N', 4, 14, 12); }],
    [978, r => { r.slotX(2, 9, 8); r.ledge('W', 1, 7, 15); }],
    [1023, r => { r.slotF(2, 9, 8); r.blade('W', 6, 10, 7); }],
    [1068, r => { r.across(-1, 7); r.ledge('S', 9, 9, 14); r.ledge('S', 1, 8, 11); }],
    [1113, r => { r.slotF(-3, 9, 6); r.ledge('E', 1, 12, 14); }],
    [1158, r => { r.across(-5, 9); r.ledge('N', 5, 13, 15); }],
    [1203, r => { r.ledge('S', 0, 13, 36); r.ledge('N', -7, 7, 10); }],
    [1248, r => { r.across(-5, 7); r.ledge('W', 6, 10, 14); }],
    [1293, r => { r.ledge('N', 0, 11, 36); r.blade('E', 1, 9, 7); r.ledge('E', -6, 10, 10); }],
    [1338, r => { r.along(-5, 8); r.ledge('S', -9, 11, 15); r.ledge('S', 0, 9, 14); }],
    [1383, r => { r.across(-5, 7); r.ledge('S', 7, 14, 16); }],
  ] }, [[60, 3, -12], [100, 6, -13], [140, 10, -17], [180, 13, -18], [220, 12, -19], [260, 8, -20], [300, 2, -19], [340, -3, -18], [380, -8, -16], [420, -12, -12], [460, -14, -9], [500, -15, -4], [540, -15, 1], [580, -14, 5], [620, -13, 9], [660, -10, 10], [700, -7, 11], [740, -4, 10], [780, -2, 9], [826, 0, 8], [888, -4.2, 6.8], [933, -7.8, 9.3], [978, -3.3, 10.3], [1023, 1.6, 10.4], [1068, 2.1, 15.7], [1113, -2.7, 15.5], [1158, -8.1, 15.1], [1203, -5.4, 11], [1248, -0.2, 12.1], [1293, -1.1, 6.9], [1338, 3.7, 8.2], [1383, 2.1, 12.7], [1460, 0, 8], [1580, 0, 10]]);
  for (const [d, x, F, v = 95] of [[90, 8, -12, 72], [236, 10, -19], [396, -14, -14], [560, -12, 10], [715, -7, 11], [835, -9, -3], [900, 9, -12], [1017, 0, 6], [1080, -6, 3], [1224, 0, -9], [1332, 0, 6], [1415, 0, 3]]) cp('the long plunge, ' + d + ' m down', S2.at(S2.top - d - 6).c + F, x, S2.top - d, v); // F from the middle of the half it is in
  glide(262, 94, 6.5, 39, 45, [ // in through a tall, narrow slot. As fast as the first one
    [70, r => { r.above(9.5, -27, -1); r.below(-7.8); r.post(6, 4); }],
    [112, r => { r.above(14); r.below(-4.8, 3, 27); r.post(-9, 3); r.post(11, 6); }],
    [154, r => { r.above(10); r.below(-11.3); r.post(-19, 6); r.bar(-0.7, -27, -1); }],
    [196, r => { r.above(6, -5, 27); r.below(-7, -5, 27); }],
    [238, r => { r.above(8); r.below(-8, -27, -2); r.post(8, 5); r.bar(2, 4, 27); }],
  ], [[0, 0, 0], [40, 0, 0], [70, -2, 0], [112, -0.5, 0], [154, 3, 0], [196, 0, -0.5], [238, -1, -0.5], [262, 0, 0]], { v: 72, sky: 60, auto: 134, mid: 28.5, deep: 12, side: -1 });
  // ======== 3. the last roof: the fastest. It ends in a steep sprint and a leap through the gate that hangs in the air behind its edge
  const E = downhill(3, [{ len: 139, down: 8, w: [30, 13] }, { gap: 21, drop: 4.5, low: -0.35 }, { len: 114, down: 14, w: [12.5, 11.5] }, { gap: 52, drop: 6, low: -0.6, walls: [[-1, -6, 42, 4.4], [1, 42, 59, 11, 10]], way: [[-1, 0.25], [1]] }, { len: 140, down: 16, w: [11.5, 11] }, { gap: 54, drop: 7, low: -1.15, walls: [[1, -6, 50, 4.4]], way: [[1, 0.25]] }, { len: 74, down: 18, w: [11, 10.5] }, { len: 10, down: 22, w: [10.5, 10.3] }, { len: 10, down: 27, w: [10.3, 10] }, { len: 90, down: 32, w: [10, 9] }],
    r => { r.gate(104, 2, 11); r.post(228, 1, 6); r.rib(-1, 315.5); r.over(406); r.rib(1, 512); r.post(594, -10, -4, 9); r.post(650, -9.6, -3.5, 21); r.post(674, 4, 9.3, 17); },
    [[0, 0], [60, 3], [104, 6.5], [139, 1], [164, 0], [190, -4], [228, -5], [254, -2], [274, -1.5], [326, 0], [406, 0], [450, 1.5], [466, 1.5], [524, 0], [564, 2], [594, 3], [624, 1], [650, 0.5], [674, 0], [714, 0]], 420);
  rest('last roof', E, 34, 0, 72); rest('before the wide hole in the last roof', E, 222, -4, 72); rest('before the last hole', E, 412, 0, 72); rest('before the last sprint', E, 546, 0, 72);
  return E;
};
