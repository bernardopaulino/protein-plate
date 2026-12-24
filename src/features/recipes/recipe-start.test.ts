import { describe, expect, it } from "vitest";
import { recipeStart } from "./recipe-start";

describe("ponto de partida das receitas (o URL)", () => {
  it("sem nada, tudo por defeito", () => {
    expect(recipeStart({})).toEqual({
      choice: null,
      foods: [],
      minutes: null,
      servings: 1,
      target: null,
      equipment: null,
      variant: 1,
    });
  });

  it("'Gerar outra' repete a receita: refeição, alimentos, tempo, doses, proteína e cozinha", () => {
    expect(
      recipeStart({
        refeicao: "jantar",
        alimentos: "salmao,batata",
        tempo: "30",
        doses: "2",
        proteina: "45",
        equipamento: "oven,stove",
        variante: "3",
      }),
    ).toEqual({
      choice: "jantar",
      foods: ["salmao", "batata"],
      minutes: 30,
      servings: 2,
      target: 45,
      equipment: ["oven", "stove"],
      variant: 3,
    });
  });

  it("'nenhum' é sem cozinhar; eletrodomésticos desconhecidos contam como não escolhidos", () => {
    expect(recipeStart({ equipamento: "nenhum" }).equipment).toEqual([]);
    expect(recipeStart({ equipamento: "x,oven" }).equipment).toEqual(["oven"]);
    expect(recipeStart({ equipamento: "x" }).equipment).toBeNull();
  });

  it("valores estragados ou repetidos no URL não contam", () => {
    const start = recipeStart({
      refeicao: ["almoco", "jantar"],
      tempo: "abc",
      doses: "",
      proteina: "-3",
      alimentos: ",,",
    });
    expect(start).toEqual(recipeStart({}));
  });
});
