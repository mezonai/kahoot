/** Return a copy of the list with the item at `from` moved to `to`. */
const moveItem = <T>(list: T[], from: number, to: number): T[] => {
  const newList = [...list];
  const [item] = newList.splice(from, 1);
  newList.splice(to, 0, item);
  return newList;
};
export default moveItem;
