import type { FC } from 'react';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DiaryWeekDayResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { buildDayHref } from '@supertool/entities/src/diary-day/model/build-day-href';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';

import { WeekDay } from './week-days/WeekDay';
import styles from './WeekDays.module.scss';

interface Props {
  dayList: DiaryWeekDayResponseDto[];
}

export const WeekDays: FC<Props> = ({ dayList }) => (
  <ul className={styles.list}>
    {dayList.map((day) => (
      <li key={day.date} className={styles.item}>
        {day.isOpen ? (
          <Link
            href={day.isToday ? ROUTES.diary : buildDayHref(day.date)}
            aria-current={day.isToday ? 'date' : undefined}
            className={styles.link}
          >
            <WeekDay day={day} />
          </Link>
        ) : (
          <div className={styles.closed}>
            <WeekDay day={day} />
          </div>
        )}
      </li>
    ))}
  </ul>
);
