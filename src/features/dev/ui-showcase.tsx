"use client";

import { RadioGroup } from "@base-ui/react/radio-group";
import { useState } from "react";
import { FilterChips, SuggestionChip } from "@/components/protein/chips";
import { FoodCard } from "@/components/protein/food-card";
import { DayTotal } from "@/components/protein/day-total";
import { Plate } from "@/components/protein/plate";
import { PortionStepper } from "@/components/protein/portion-stepper";
import { ProteinNumber } from "@/components/protein/protein-number";
import { RecipeRow } from "@/components/protein/recipe-row";
import { OptionCard } from "@/components/option-card";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { recipePlate } from "@/content/food-images";
import { Link } from "@/i18n/navigation";

const SEGMENTS = [
  { key: "pequeno-almoco", value: 18 },
  { key: "almoco", value: 75 },
  { key: "jantar", value: 44 },
];

/** Every base component, to review focus states, keyboard and both themes. */
export function UiShowcase() {
  const [count, setCount] = useState(1.5);
  const [chips, setChips] = useState<string[]>(["lanche"]);
  const [diet, setDiet] = useState("Como de tudo");
  const [oven, setOven] = useState(true);
  const [sheet, setSheet] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-4">
        <ProteinNumber value={7.5} size="sm" />
        <ProteinNumber value={23} size="md" />
        <ProteinNumber value={46} size="lg" />
        <ProteinNumber value={137} size="xl" />
        <ProteinNumber value={160} size="hero" className="text-primary" />
      </div>
      <div className="flex items-center gap-4">
        <Plate image={recipePlate([{ foodId: "ovo", grams: 100 }])} size="lg" />
        <Plate image={recipePlate([{ foodId: "salmao", grams: 125 }])} />
        <Plate image={null} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-card bg-hero p-6 text-on-hero">
          <DayTotal total={137} target={160} segments={SEGMENTS} eaten={false} />
        </div>
        <div className="rounded-card bg-hero p-6 text-on-hero">
          <DayTotal
            total={163}
            target={160}
            segments={[...SEGMENTS, { key: "ceia", value: 26 }]}
            eaten
            kcal={1850}
          />
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span>Skyr natural</span>
        <PortionStepper
          count={count}
          onChange={setCount}
          onRemove={() => setCount(0.5)}
          decreaseLabel="Menos meia porção"
          increaseLabel="Mais meia porção"
          removeLabel="Tirar"
        />
      </div>
      <FoodCard
        name="Atum em lata ao natural"
        portion="1 lata (escorrida)"
        protein={15}
        href="/dev/ui"
      />
      <SuggestionChip
        protein={16.5}
        title="Skyr natural"
        detail="1 iogurte · Lanche"
        onSelect={() => {}}
        actionLabel="Adicionar"
      />
      <FilterChips
        label="Refeição"
        options={[
          { value: "almoco", label: "Almoço" },
          { value: "lanche", label: "Lanche" },
          { value: "jantar", label: "Jantar" },
        ]}
        selected={chips}
        onChange={setChips}
        multiple
      />
      <RecipeRow
        title="Salada de grão com atum"
        detail="Almoço · 10 min"
        protein={35}
        href="/dev/ui"
      />
      <div className="flex flex-wrap gap-2">
        <Button>Principal</Button>
        <Button variant="secondary">Secundário</Button>
        <Button variant="soft">Suave</Button>
        <Button variant="ghost">Fantasma</Button>
        <Button variant="danger">Apagar</Button>
        <Button disabled>Desligado</Button>
        <Link href="/dev/ui" className={buttonVariants({ variant: "secondary" })}>
          Ligação
        </Link>
      </div>
      <RadioGroup
        aria-label="Dieta"
        value={diet}
        onValueChange={setDiet}
        className="grid gap-3 sm:grid-cols-2"
      >
        {["Como de tudo", "Vegetariana"].map((option) => (
          <OptionCard
            key={option}
            role="radio"
            value={option}
            selected={diet === option}
            title={option}
          />
        ))}
      </RadioGroup>
      <OptionCard
        role="checkbox"
        selected={oven}
        onSelect={() => setOven(!oven)}
        title="Forno"
        detail="Escolha múltipla"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Input aria-label="Procurar" placeholder="Procurar alimento" />
        <Input aria-label="Peso" scale="lg" defaultValue="70" />
        <Select aria-label="Ordenar">
          <option>Mais proteína</option>
          <option>Nome</option>
        </Select>
      </div>
      <label className="flex min-h-11 items-center gap-2">
        <Switch checked={oven} onCheckedChange={setOven} />
        Interruptor
      </label>
      <Button variant="secondary" className="self-start" onClick={() => setSheet(true)}>
        Abrir a folha
      </Button>
      <BottomSheet
        open={sheet}
        onOpenChange={setSheet}
        title="Folha inferior"
        showTitle
        closeLabel="Fechar"
      >
        <p className="px-4 pb-8">Fecha com o botão, com Escape ou a arrastar para baixo.</p>
      </BottomSheet>
    </div>
  );
}
