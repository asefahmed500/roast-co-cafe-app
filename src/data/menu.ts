/** Bundled catalog used when the API is unreachable, so browsing still works offline. */
import type { CafeDTO, MenuItemDTO } from "../../shared/types";

export const FALLBACK_CAFES: CafeDTO[] = [
  { id: "gulshan-2", name: "Gulshan 2", address: "Road 11 · Open until 11 pm", distance: "0.8 km", openUntil: "11 pm", tint: "#F6E8D3" },
  { id: "banani", name: "Banani", address: "Road 27 · Open until 10 pm", distance: "2.1 km", openUntil: "10 pm", tint: "#ECDCC2" },
  { id: "dhanmondi", name: "Dhanmondi", address: "Road 8 · Open until 11 pm", distance: "4.6 km", openUntil: "11 pm", tint: "#ECDCC2" },
];

export const FALLBACK_MENU: MenuItemDTO[] = [
  { id: "caramel-latte", name: "Caramel Latte", description: "Espresso, steamed milk and a ribbon of house caramel.", price: 260, category: "Hot", illustration: "cup", rating: 4.8, reviews: 126, minutes: 5, tint: "#ECDCC2" },
  { id: "iced-americano", name: "Iced Americano", description: "Double shot poured over ice.", price: 190, category: "Cold", illustration: "iced", rating: 4.7, reviews: 98, minutes: 4, tint: "#DFE6D3" },
  { id: "butter-croissant", name: "Butter Croissant", description: "Baked fresh every morning.", price: 150, category: "Bakery", illustration: "croi", rating: 4.9, reviews: 214, minutes: 2, tint: "#DFE6D3" },
  { id: "choco-cake", name: "Choco Cake", description: "Dark chocolate, soft sponge.", price: 280, category: "Bakery", illustration: "cake", rating: 4.6, reviews: 87, minutes: 3, tint: "#DFE6D3" },
  { id: "flat-white", name: "Flat White", description: "Velvety micro-foam over a double shot.", price: 240, category: "Hot", illustration: "cup", rating: 4.8, reviews: 143, minutes: 4, tint: "#ECDCC2" },
  { id: "cold-brew", name: "Cold Brew", description: "Steeped for 18 hours, served over ice.", price: 210, category: "Cold", illustration: "iced", rating: 4.7, reviews: 76, minutes: 3, tint: "#DFE6D3" },
  { id: "masala-chai", name: "Masala Chai", description: "Black tea, milk and warm spices.", price: 120, category: "Tea", illustration: "cup", rating: 4.5, reviews: 61, minutes: 5, tint: "#DFE6D3" },
  { id: "matcha-latte", name: "Matcha Latte", description: "Stone-ground matcha with steamed milk.", price: 270, category: "Tea", illustration: "cup", rating: 4.6, reviews: 54, minutes: 5, tint: "#DFE6D3" },
  { id: "espresso", name: "Espresso", description: "Single origin, double shot.", price: 150, category: "Hot", illustration: "cup", rating: 4.9, reviews: 189, minutes: 2, tint: "#ECDCC2" },
  { id: "cappuccino", name: "Cappuccino", description: "Espresso, foam and a dust of cocoa.", price: 230, category: "Hot", illustration: "cup", rating: 4.7, reviews: 112, minutes: 4, tint: "#ECDCC2" },
];

export const CATEGORIES = ["All", "Hot", "Cold", "Tea", "Bakery"] as const;
