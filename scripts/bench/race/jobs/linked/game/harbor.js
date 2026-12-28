export const INGREDIENTS = {
  noodle: { name: "Hand-pulled noodles", price: 2, stock: 20 },
  broth: { name: "Bone broth", price: 3, stock: 12 },
  squid: { name: "Harbor squid", price: 5, stock: 6 },
  egg: { name: "Soy egg", price: 1, stock: 15 },
  chili: { name: "Red chili", price: 1, stock: 10 },
};
export const DISHES = [
  { id: "plain", name: "Plain bowl", price: 8, uses: [{ of: "noodle", n: 1 }, { of: "broth", n: 1 }] },
  { id: "squid", name: "Squid bowl", price: 16, uses: [{ of: "noodle", n: 1 }, { of: "broth", n: 1 }, { of: "squid", n: 2 }] },
  { id: "fire", name: "Fire noodles", price: 12, uses: [{ of: "noodle", n: 2 }, { of: "chili", n: 3 }, { of: "egg", n: 1 }] },
];
export const GUESTS = [
  { id: "sailor", name: "Old sailor", patience: 6, tip: 1, wants: [{ dish: "squid", weight: 3 }, { dish: "plain", weight: 1 }] },
  { id: "student", name: "Hungry student", patience: 9, tip: 0, wants: [{ dish: "plain", weight: 5 }, { dish: "fire", weight: 2 }] },
  { id: "captain", name: "Ferry captain", patience: 4, tip: 5, wants: [{ dish: "fire", weight: 1 }] },
];
export const HAPPENINGS = [
  { id: "rain", name: "Rain", when: "day", every: 3, does: [{ do: "arrive", guest: "sailor" }, { do: "mood", by: -1 }] },
  { id: "boat", name: "Fishing boat", when: "day", every: 2, does: [{ do: "stock", of: "squid", n: 4 }] },
  { id: "rush", name: "Rush", when: "served", every: 5, does: [{ do: "arrive", guest: "student" }, { do: "arrive", guest: "student" }] },
];
