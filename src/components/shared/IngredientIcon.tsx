import React from 'react';
import { SvgXml } from 'react-native-svg';
import { INGREDIENT_SVGS } from './ingredientSvgs.generated';

interface Props {
  /** `ingredients.icon_key` maps to assets/ingredients/<icon_key>.svg */
  iconKey: string;
  size?: number;
  opacity?: number;
}

/** Flat 24x24 vector food art (bundled offline). Falls back safely for unknown keys - zero platform emojis. */
export const IngredientIcon = React.memo(function IngredientIcon({ iconKey, size = 20, opacity = 1 }: Props) {
  const xml = INGREDIENT_SVGS[iconKey] ?? INGREDIENT_SVGS._fallback;
  return <SvgXml xml={xml} width={size} height={size} opacity={opacity} />;
});
