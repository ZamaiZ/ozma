/** De onde vem a figura do corpo; as licenças pedem a atribuição. */
const License = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

export function Credits() {
  return (
    <p>
      Figura do corpo feita a partir de BodyParts3D, © DBCLS, <License href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 JP</License>, e de Z-Anatomy,{' '}
      <License href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</License>. As imagens geradas são compartilhadas sob CC BY-SA 4.0.
    </p>
  )
}
