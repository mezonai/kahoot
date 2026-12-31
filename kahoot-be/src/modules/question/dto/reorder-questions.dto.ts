import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class ReorderQuestionsDto {
  @ApiProperty({
    type: [String],
    description: 'Ids of all questions of the game, in the new order',
  })
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  questionIds: string[];
}
