export const prepareConcurrencyLimit = (limit) => {
  const waitingList = [];
  let runningCount = 0;

  const takeSlot = () => {
    if (runningCount < limit) {
      runningCount += 1;

      return Promise.resolve();
    }

    return new Promise((resolve) => {
      waitingList.push(resolve);
    });
  };

  const releaseSlot = () => {
    const passSlotOn = waitingList.shift();

    if (passSlotOn === undefined) {
      runningCount -= 1;

      return;
    }

    passSlotOn();
  };

  return async (task) => {
    await takeSlot();

    try {
      return await task();
    } finally {
      releaseSlot();
    }
  };
};
