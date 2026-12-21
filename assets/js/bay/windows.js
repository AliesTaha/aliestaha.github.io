import { building } from './rooms.js';
import { panes } from './panes.js';
export { attending } from './rooms.js';
export { pacific } from './hours.js';

const levels={clock:[584,1010],pier:[670,1065],bridge:[1020,1135],cypress:[996,1104]};
export const { rooms, evening, lightWindows } = building(panes,levels,887,1774);
