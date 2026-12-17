export { BoardCanvasView } from './components/BoardCanvasView.tsx';
export { BoardsHome } from './components/BoardsHome.tsx';
export { useCanvasStore } from './canvasStore.ts';
export {
  createUserBoard,
  deleteUserBoard,
  duplicateUserBoard,
  flushPendingBoardSync,
  listUserBoards,
  loadBoardById,
  saveBoardSnapshot,
} from './boardService.ts';
export type { BoardRecord, CanvasObject, CanvasSnapshot } from './types.ts';
