import {pickupWalkthrough,wantsWalkthrough} from '/walkthrough-steps.mjs';

export function startWalkthrough(apply,launchButton, panel=document.querySelector('#walkthrough')) {
  if (!wantsWalkthrough(window.location.search)) return false;

  const navigation = panel.querySelector('#walkthrough-steps');
  const description = panel.querySelector('#walkthrough-description');
  const position = panel.querySelector('#walkthrough-position');
  const back = panel.querySelector('#walkthrough-back');
  const next = panel.querySelector('#walkthrough-next');
  const retry = panel.querySelector('#walkthrough-retry');
  let active = 0;
  let requested = 0;
  let busy = false;
  let failed = false;

  const steps = pickupWalkthrough.map((step,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = step.name;
    button.addEventListener('click',() => go(index,true,button));
    navigation.append(button);
    return button;
  });

  function updateControls() {
    back.disabled = busy || active === 0;
    next.disabled = busy || active === steps.length - 1;
    retry.hidden = busy || !failed;
    for (const [index,button] of steps.entries()) {
      button.disabled = busy;
      if (index === active) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    }
    panel.setAttribute('aria-busy',String(busy));
    position.textContent = 'Step ' + (active + 1) + ' of ' + steps.length;
  }

  async function go(index,scroll,trigger) {
    const step = pickupWalkthrough[index];
    if (busy || !step) return;
    requested = index;
    busy = true;
    failed = false;
    updateControls();
    description.textContent = 'Loading ' + step.name.toLowerCase() + '…';
    try {
      const applied = await apply(step);
      if (!applied) throw new Error('Demo plan unavailable.');
      active = index;
      description.textContent = step.instruction;
    } catch {
      failed = true;
      description.textContent = 'This step did not load. Retry to rebuild the demo plan.';
    } finally {
      busy = false;
      updateControls();
    }
    if (scroll && !failed) {
      document.getElementById(step.destination)?.scrollIntoView({block:'start'});
      const focus = trigger?.disabled || trigger?.hidden ? steps[active] : trigger;
      focus?.focus({preventScroll:true});
    } else if (failed && trigger) retry.focus({preventScroll:true});
  }

  back.addEventListener('click',() => go(active-1,true,back));
  next.addEventListener('click',() => go(active+1,true,next));
  retry.addEventListener('click',() => go(requested,true,retry));
  document.body.dataset.walkthrough = 'pickup';
  if (launchButton) launchButton.hidden = true;
  panel.hidden = false;
  void go(0,false,null);
  return true;
}
