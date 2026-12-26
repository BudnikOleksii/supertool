import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NavItemIcon } from './NavItemIcon';

describe('NavItemIcon', () => {
  it.each([
    { icon: 'dashboard', className: 'lucide-layout-dashboard' },
    { icon: 'arrows', className: 'lucide-arrow-left-right' },
  ] as const)('draws the icon of the key $icon, hidden from assistive technology', (testCase) => {
    const { container } = render(<NavItemIcon icon={testCase.icon} />);
    const icon = container.querySelector('svg');

    expect(icon?.classList.contains(testCase.className)).toBe(true);
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws nothing for an item without an icon', () => {
    const { container } = render(<NavItemIcon icon={undefined} />);

    expect(container.innerHTML).toBe('');
  });
});
