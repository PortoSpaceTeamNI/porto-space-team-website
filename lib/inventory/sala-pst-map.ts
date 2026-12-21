import type { InvMapShape } from "@/db/schema";

/**
 * Planta inicial da «Sala PST» (quatro contentores de 2,44 m lado a lado, 6 m de
 * fundo), decalcada de "Planta Contentor PST". Vem do INVENTARIUS (migração 00006).
 * As formas não têm ligação a sítios: ligam-se na app (campo `link`, ex.: "L12").
 */
export const SALA_PST_MAP = {
  name: "Sala PST",
  width: 976,
  height: 600,
  shapes: [
  {
    "id": "s1",
    "label": "Sofá",
    "kind": "furniture",
    "color": "#cbb79a",
    "x": 45,
    "y": 5,
    "w": 200,
    "h": 90,
    "link": ""
  },
  {
    "id": "s2",
    "label": "Armário azul",
    "kind": "storage",
    "color": "#2563eb",
    "x": 5,
    "y": 130,
    "w": 120,
    "h": 60,
    "link": ""
  },
  {
    "id": "s3",
    "label": "Bancada esquerda",
    "kind": "storage",
    "color": "#ecd9b8",
    "x": 5,
    "y": 190,
    "w": 85,
    "h": 170,
    "link": ""
  },
  {
    "id": "s4",
    "label": "Extintor",
    "kind": "fixture",
    "color": "#facc15",
    "x": 10,
    "y": 375,
    "w": 95,
    "h": 95,
    "link": ""
  },
  {
    "id": "s5",
    "label": "Armário amarelo",
    "kind": "storage",
    "color": "#f5b400",
    "x": 5,
    "y": 495,
    "w": 50,
    "h": 95,
    "link": ""
  },
  {
    "id": "s6",
    "label": "Móvel pequeno",
    "kind": "storage",
    "color": "#6b4423",
    "x": 215,
    "y": 245,
    "w": 25,
    "h": 60,
    "link": ""
  },
  {
    "id": "s7",
    "label": "Estante cinzenta",
    "kind": "storage",
    "color": "#c4c8cf",
    "x": 250,
    "y": 5,
    "w": 40,
    "h": 305,
    "link": ""
  },
  {
    "id": "s8",
    "label": "Bancada cinzenta",
    "kind": "furniture",
    "color": "#dfe2e6",
    "x": 335,
    "y": 5,
    "w": 95,
    "h": 40,
    "link": ""
  },
  {
    "id": "s9",
    "label": "Mesa central",
    "kind": "furniture",
    "color": "#d2a86e",
    "x": 380,
    "y": 210,
    "w": 225,
    "h": 180,
    "link": ""
  },
  {
    "id": "s10",
    "label": "Secretária 1",
    "kind": "furniture",
    "color": "#d2a86e",
    "x": 440,
    "y": 5,
    "w": 70,
    "h": 60,
    "link": ""
  },
  {
    "id": "s11",
    "label": "Secretária 2",
    "kind": "furniture",
    "color": "#d2a86e",
    "x": 525,
    "y": 5,
    "w": 70,
    "h": 60,
    "link": ""
  },
  {
    "id": "s12",
    "label": "Equipamento",
    "kind": "storage",
    "color": "#555b63",
    "x": 600,
    "y": 5,
    "w": 50,
    "h": 55,
    "link": ""
  },
  {
    "id": "s13",
    "label": "Armário cinzento",
    "kind": "storage",
    "color": "#c4c8cf",
    "x": 660,
    "y": 5,
    "w": 70,
    "h": 90,
    "link": ""
  },
  {
    "id": "s14",
    "label": "Mesa direita",
    "kind": "furniture",
    "color": "#d2a86e",
    "x": 685,
    "y": 235,
    "w": 145,
    "h": 120,
    "link": ""
  },
  {
    "id": "s15",
    "label": "Bancada janela",
    "kind": "furniture",
    "color": "#8b5a2b",
    "x": 500,
    "y": 535,
    "w": 225,
    "h": 60,
    "link": ""
  },
  {
    "id": "s16",
    "label": "Armário T1",
    "kind": "storage",
    "color": "#8b5a2b",
    "x": 745,
    "y": 5,
    "w": 70,
    "h": 60,
    "link": ""
  },
  {
    "id": "s17",
    "label": "Armário T2",
    "kind": "storage",
    "color": "#8b5a2b",
    "x": 820,
    "y": 5,
    "w": 70,
    "h": 60,
    "link": ""
  },
  {
    "id": "s18",
    "label": "Armário T3",
    "kind": "storage",
    "color": "#8b5a2b",
    "x": 895,
    "y": 5,
    "w": 75,
    "h": 60,
    "link": ""
  },
  {
    "id": "s19",
    "label": "Armário D1",
    "kind": "storage",
    "color": "#8b5a2b",
    "x": 910,
    "y": 65,
    "w": 60,
    "h": 70,
    "link": ""
  },
  {
    "id": "s20",
    "label": "Armário D2",
    "kind": "storage",
    "color": "#8b5a2b",
    "x": 910,
    "y": 140,
    "w": 60,
    "h": 70,
    "link": ""
  },
  {
    "id": "s21",
    "label": "Armário grande",
    "kind": "storage",
    "color": "#6b4423",
    "x": 900,
    "y": 215,
    "w": 70,
    "h": 200,
    "link": ""
  },
  {
    "id": "s22",
    "label": "Armário claro",
    "kind": "storage",
    "color": "#f8d49a",
    "x": 910,
    "y": 415,
    "w": 60,
    "h": 115,
    "link": ""
  },
  {
    "id": "s23",
    "label": "Bancada canto",
    "kind": "furniture",
    "color": "#6b4423",
    "x": 770,
    "y": 535,
    "w": 135,
    "h": 65,
    "link": ""
  },
  {
    "id": "s24",
    "label": "Armário verde",
    "kind": "storage",
    "color": "#15803d",
    "x": 910,
    "y": 535,
    "w": 60,
    "h": 60,
    "link": ""
  },
  {
    "id": "s25",
    "label": "Porta",
    "kind": "fixture",
    "color": "#94a3b8",
    "x": 30,
    "y": 590,
    "w": 180,
    "h": 10,
    "link": ""
  },
  {
    "id": "s26",
    "label": "Janela",
    "kind": "fixture",
    "color": "#7dd3fc",
    "x": 280,
    "y": 590,
    "w": 170,
    "h": 10,
    "link": ""
  },
  {
    "id": "s27",
    "label": "Janela",
    "kind": "fixture",
    "color": "#7dd3fc",
    "x": 525,
    "y": 590,
    "w": 170,
    "h": 10,
    "link": ""
  },
  {
    "id": "s28",
    "label": "Janela",
    "kind": "fixture",
    "color": "#7dd3fc",
    "x": 775,
    "y": 590,
    "w": 170,
    "h": 10,
    "link": ""
  }
] as InvMapShape[],
};
