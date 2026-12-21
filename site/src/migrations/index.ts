import * as migration_20261221_010456_initial from './20261221_010456_initial';

export const migrations = [
  {
    up: migration_20261221_010456_initial.up,
    down: migration_20261221_010456_initial.down,
    name: '20261221_010456_initial'
  },
];
