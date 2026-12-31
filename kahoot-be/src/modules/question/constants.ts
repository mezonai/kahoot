import { FindOptionsOrder } from 'typeorm';
import { Question } from './entities/question.entity';

// createdAt and id keep the order stable if two questions share a position
export const QUESTION_ORDER: FindOptionsOrder<Question> = {
  position: 'ASC',
  createdAt: 'ASC',
  id: 'ASC',
};
