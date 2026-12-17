import type { EraConfig } from "./types";

export const ERA_2000_CONFIG: EraConfig = {
  id: "2000",
  label: "Y2K Toy Box",
  yearBadge: "[2000]",
  windowTitle: "COLORING_BOOK.EXE",
  bgmUrl: "/assets/audio/bgm-2000.mp3",
  defaultCrayonColors: [
    { id: "cherry-pop", name: "Cherry Pop", hex: "#E04F4F" },
    { id: "toy-orange", name: "Toy Orange", hex: "#F27D30" },
    { id: "sunburst", name: "Sunburst", hex: "#F4C430" },
    { id: "clover-green", name: "Clover Green", hex: "#52A858" },
    { id: "sky-crayon", name: "Sky Crayon", hex: "#4B9CD3" },
    { id: "denim-blue", name: "Denim Blue", hex: "#3B5B8A" },
    { id: "bubblegum", name: "Bubblegum", hex: "#E87EA1" },
    { id: "teddy-brown", name: "Teddy Brown", hex: "#8C5A3C" },
  ],
  sketches: [
    {
      id: "robo-cat",
      title: "Robo-Cat",
      svgPath: "/assets/eras/2000/01-robo-cat.svg",
      description: "Chubby Pocket Robo-Cat",
    },
    {
      id: "pixel-pet",
      title: "Pixel Pet",
      svgPath: "/assets/eras/2000/02-pixel-pet.svg",
      description: "Keychain Pixel Pet Egg",
    },
    {
      id: "handheld-console",
      title: "Pocket Boy",
      svgPath: "/assets/eras/2000/03-handheld-console.svg",
      description: "Chunky Retro Handheld Console",
    },
    {
      id: "04-movie-poster",
      title: "Retro Movie Poster",
      svgPath: "/assets/eras/2000/04-movie-poster.svg",
      description: "2000s sci-fi cinema poster",
    },
    {
      id: "05-bike-crew",
      title: "Bike Crew Adventure",
      svgPath: "/assets/eras/2000/05-bike-crew.svg",
      description: "3 kids with backpacks & helmets on bikes",
    },
  ],
};
