export const reservationsKeys = {
    all: ['reservations'],
    windows: () => [...reservationsKeys.all, 'window'],
    window: (query) => [...reservationsKeys.windows(), query],
};
