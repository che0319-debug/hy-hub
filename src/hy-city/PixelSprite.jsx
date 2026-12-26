import { avatarUrl } from '../botRoster'

export default function PixelSprite({ id, name, size = 36, umbrella = false, ping = false, selected = false }) {
  return (
    <span className={'hc-sprite' + (selected ? ' is-sel' : '')} style={{ width: size, height: size }} title={name}>
      <img src={avatarUrl(id)} alt="" width={size} height={size} />
      {umbrella && <i className="hc-umbrella" aria-hidden="true" />}
      {ping && <b className="hc-ping" aria-label="有新動態">!</b>}
    </span>
  )
}
