import type { CSSProperties, ReactNode } from 'react';
import { FlowerLotusIcon } from '@phosphor-icons/react';
import Ico from './Ico';

interface Props {
  children?: ReactNode;
  sub?: ReactNode;
  tilt?: number;
  small?: boolean;
  back?: boolean;
  style?: CSSProperties;
}

/** A lined index card. `back` renders the plain card back used in the deck. */
export default function IndexCard({ children, sub, tilt = 0, small, back, style }: Props) {
  return (
    <div
      className={`index-card ${small ? 'small' : ''} ${back ? 'back' : ''}`}
      style={{ transform: `rotate(${tilt}deg)`, ...style }}
    >
      {back ? (
        <div className="card-back-mark">
          <Ico as={FlowerLotusIcon} weight="duotone" size={56} />
        </div>
      ) : (
        <>
          <div className="card-name">{children}</div>
          {sub && <div className="card-sub">{sub}</div>}
        </>
      )}
    </div>
  );
}
