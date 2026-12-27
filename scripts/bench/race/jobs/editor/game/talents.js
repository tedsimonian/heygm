// The talent tree. next lists the talents that open after this one.
const TALENTS = {
  root: { title: "First Ember", points: 0, life: 0, power: 0, next: ["warm", "swift", "calm"] },
  warm: { title: "Warm Hands", points: 1, life: 0, power: 2, next: ["blaze"] },
  blaze: { title: "Blaze", points: 1, life: 0, power: 4, next: ["inferno", "ash"] },
  inferno: { title: "Inferno", points: 3, life: 0, power: 12, next: [] },
  ash: { title: "Ash Cloak", points: 2, life: 15, power: 2, next: [] },
  swift: { title: "Swift Feet", points: 1, life: 5, power: 0, next: ["wind-kin"] },
  "wind-kin": { title: "Wind Kin", points: 1, life: 5, power: 1, next: ["storm-eye", "ash"] },
  "storm-eye": { title: "Eye of the Storm", points: 3, life: 10, power: 8, next: [] },
  calm: { title: "Calm Heart", points: 1, life: 10, power: 0, next: ["deep-ice"] },
  "deep-ice": { title: "Deep Ice", points: 1, life: 15, power: 1, next: ["glacier"] },
  glacier: { title: "Glacier", points: 3, life: 40, power: 3, next: [] },
};
