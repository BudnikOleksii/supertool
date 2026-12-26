import type { FC } from 'react';

import { AdvantagesSection } from './landing-screen/AdvantagesSection';
import { FaqSection } from './landing-screen/FaqSection';
import { FooterSection } from './landing-screen/FooterSection';
import { HeroSection } from './landing-screen/HeroSection';
import { ReviewsSection } from './landing-screen/ReviewsSection';
import styles from './LandingScreen.module.scss';

export const LandingScreen: FC = () => (
  <div className={styles.landing}>
    <HeroSection />
    <AdvantagesSection />
    <ReviewsSection />
    <FaqSection />
    <FooterSection />
  </div>
);
