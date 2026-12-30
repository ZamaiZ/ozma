import type { SyntheticEvent } from 'react'
import { FaUtensils } from 'react-icons/fa6'
import type { Dish } from '../domain/meals'

export const photoUrl = (photo: string) => `/img/food/${photo}.webp`

/** A foto que falha some sem tirar o lugar dela. */
export const hideBroken = (event: SyntheticEvent<HTMLImageElement>) => void (event.currentTarget.style.visibility = 'hidden')

const Photo = ({ name, className }: { name: string; className?: string }) => <img className={className} src={photoUrl(name)} alt="" draggable={false} onError={hideBroken} />

/** A foto do prato pronto, ou o prato desenhado com as fotos dos alimentos; a fruta vai ao lado. */
export function MealPicture({ dish, size }: { dish: Pick<Dish, 'photo' | 'plate' | 'fruit'>; size: number }) {
  return (
    <span className="meal-picture" style={{ ['--size' as string]: `${size}px` }} aria-hidden="true">
      {dish.plate ? (
        <span className="plate">
          {dish.plate.map((photo) => (
            <Photo key={photo} name={photo} />
          ))}
        </span>
      ) : dish.photo ? (
        <Photo key={dish.photo} name={dish.photo} />
      ) : (
        <FaUtensils className="meal-blank" />
      )}
      {dish.fruit && <Photo key={dish.fruit.id} className="meal-fruit" name={dish.fruit.photo} />}
    </span>
  )
}
