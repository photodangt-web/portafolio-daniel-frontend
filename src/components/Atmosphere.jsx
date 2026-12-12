export default function Atmosphere({ variant = 'mesh' }) {
  if (variant === 'grain') {
    return (
      <div className="atmosphere" aria-hidden>
        <div className="atmosphere-grain" />
      </div>
    )
  }

  return (
    <div className="atmosphere" aria-hidden>
      <div className="atmosphere-mesh" />
      <div className="atmosphere-noise" />
    </div>
  )
}
