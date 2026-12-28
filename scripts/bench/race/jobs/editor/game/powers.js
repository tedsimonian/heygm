// Every power the walker can use. wait is in seconds.
const POWERS = [
  { id: "spark", name: "Spark", kind: "fire", damage: 4, wait: 0.5, range: 120, about: "A quick little flame." },
  { id: "fireball", name: "Fire Ball", kind: "fire", damage: 14, wait: 3, range: 200, about: "Slow, but it hurts." },
  { id: "ember-rain", name: "Ember Rain", kind: "fire", damage: 9, wait: 6, range: 320, about: "Falls on everyone near." },
  { id: "frost-step", name: "Frost Step", kind: "ice", damage: 2, wait: 4, range: 60, about: "Leaves ice where you stood." },
  { id: "ice-wall", name: "Ice Wall", kind: "ice", damage: 0, wait: 8, range: 90, about: "Stops anything for a while." },
  { id: "hail", name: "Hail", kind: "ice", damage: 7, wait: 5, range: 260, about: "Small stones of ice." },
  { id: "gust", name: "Gust", kind: "wind", damage: 1, wait: 2, range: 180, about: "Pushes enemies away." },
  { id: "storm", name: "Storm", kind: "wind", damage: 20, wait: 12, range: 400, about: "The big one." },
];
