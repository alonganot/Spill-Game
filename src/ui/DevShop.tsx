import { useSyncExternalStore } from 'react';
import { PRODUCTS } from '../data/gems';
import { devShop, subscribeDevShop } from '../mobile/devShop';
import { PAYOUT_STEPS } from '../mobile/purchases';
import { ConfirmDialog } from './ConfirmDialog';

/** The stand-in App Store's sheet (Settings → Developer): a purchase ends however whoever is testing says. Local builds only, like `DevAd`. */
export function DevShop() {
  const { open } = useSyncExternalStore(subscribeDevShop, devShop, devShop);
  if (!open) return null;
  return (
    <ConfirmDialog
      title={`Stand-in shop: ${open.product}, $${PRODUCTS[open.product].usd}`}
      body="Local builds only. How does this purchase end?"
      onEscape={open.cancel}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => open.buy()}>
            Buy
          </button>
          <button type="button" className="btn btn-menu" onClick={open.cancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-menu" onClick={open.fail}>
            Fail
          </button>
          <button type="button" className="btn btn-menu" onClick={open.wait}>
            Wait for approval
          </button>
          {PAYOUT_STEPS.map((step) => (
            <button key={step} type="button" className="btn btn-menu" onClick={() => open.buy(step)}>
              Buy, crash once {step}
            </button>
          ))}
        </>
      }
    />
  );
}
