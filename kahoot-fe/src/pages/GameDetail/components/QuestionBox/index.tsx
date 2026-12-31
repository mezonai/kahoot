import MoveButtons from "@/components/MoveButtons";
import { EQuestionErrorTypes } from "@/constants/QuestionErrorTypes";
import { IQuestion } from "@/interfaces/questionTypes";
import { GameContext } from "@/providers/ContextProvider/GameProvider";
import questionServices from "@/services/questionServices";
import GameActions from "@/stores/gameStore/gameAction";
import generateId from "@/utils/functions/generateId";
import moveItem from "@/utils/functions/moveItem";
import { useCallback, useContext, useState } from "react";
import { toast } from "react-toastify";
import QuestionItem from "../QuestionItem";
interface QuestionItemProps {
  questions: IQuestion[];
  gameId: string;
}
const QuestionBox = ({ questions, gameId }: QuestionItemProps) => {
  const { gameDispatch, gameState } = useContext(GameContext);

  const [isReordering, setIsReordering] = useState(false);

  const handleMoveQuestion = async (from: number, to: number) => {
    const newQuestions = moveItem(questions, from, to);
    setIsReordering(true);
    gameDispatch(GameActions.changeListQuestion(newQuestions));
    try {
      const response = await questionServices.reorderQuestions(
        gameId,
        newQuestions.map((question) => question.id ?? "")
      );
      if (response.statusCode !== 200) {
        throw new Error("Failed to reorder questions");
      }
    } catch (error) {
      console.log("error", error);
      gameDispatch(GameActions.changeListQuestion(questions));
      toast.error(
        // "Đổi thứ tự câu hỏi không thành công, vui lòng tải lại trang!"
        "Failed to reorder questions, please reload the page!"
      );
    } finally {
      setIsReordering(false);
    }
  };

  const handleOpenModalConfirmDeleteQuestion = (questionId: string) => {
    gameDispatch(GameActions.changeSelectedQuestion(questionId));
    gameDispatch(GameActions.changeOpenModalConfirmDeleteQuestion(true));
  };

  const handleUpdateQuestion = useCallback(
    (question: IQuestion) => {
      gameDispatch(GameActions.changeIsUpdateQuestionOfGame(true));
      gameDispatch(GameActions.changeSelectedQuestion(question.id ?? ""));
      gameDispatch(GameActions.changeOldQuestionData(question));
    },
    [gameDispatch]
  );

  const handleAddQuestion = useCallback(() => {
    if (gameState.isCreateQuestionOfGame) {
      toast.warning(
        // "Có câu hỏi chưa lưu, vui lòng lưu câu hỏi trước khi thêm mới!"
        "You have an unsaved question, please save it before adding a new one!"
      );
      return;
    }
    const id = generateId(6, "mixed");
    const newQuestion: IQuestion = {
      id,
      mode: "single_choice",
      title: "",
      time: 10,
      answerOptions: {
        options: ["", "", "", ""],
        correctIndex: null,
        correctIndexes: null,
      },
      questionStatus: EQuestionErrorTypes.NO_ERROR,
    };
    gameDispatch(GameActions.addQuestion([newQuestion]));
    gameDispatch(GameActions.changeSelectedQuestion(id));
    gameDispatch(GameActions.changeIsCreateQuestionOfGame(true));
    gameDispatch(GameActions.changeIsUpdateQuestionOfGame(true));
  }, [gameDispatch, gameState.isCreateQuestionOfGame]);

  return (
    <div className="flex-1 p-2 flex gap-2 flex-col lg:overflow-y-auto [&::-webkit-scrollbar]:w-[3px] [&::-webkit-scrollbar-thumb]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-lg [&::-webkit-scrollbar-track]:bg-transparent">
      <div className="mt-2 font-coiny">
        {/* Danh sách câu hỏi */}
        List of Questions
      </div>
      {questions.map((question, index) => (
        <div key={question.id} className="flex items-start gap-2">
          <MoveButtons
            index={index}
            total={questions.length}
            disabled={isReordering || gameState.isCreateQuestionOfGame}
            onMove={handleMoveQuestion}
          />
          <div className="flex-1 min-w-0">
            <QuestionItem
              gameId={gameId}
              handleUpdateQuestion={handleUpdateQuestion}
              isEditing={
                gameState.isUpdateQuestionOfGame &&
                gameState.selectedQuestion?.id === question.id
              }
              onOpenModalConfirmDeleteQuestion={
                handleOpenModalConfirmDeleteQuestion
              }
              question={question}
              index={index + 1}
            />
          </div>
        </div>
      ))}
      <div className="flex justify-center items-center gap-2 my-5">
        <button
          onClick={handleAddQuestion}
          disabled={isReordering}
          className="bg-none outline-none text-3xl  bg-[#6B00E7] hover:border-transparent font-coiny w-[60px] h-[60px] rounded-full p-0 flex items-center justify-center focus:outline-none hover:scale-[1.03] active:scale-[0.97] filter brightness-100 hover:brightness-110 transition-all duration-300 ease-in-out shadow-md shadow-blue-400"
        >
          +
        </button>
      </div>
    </div>
  );
};
export default QuestionBox;
