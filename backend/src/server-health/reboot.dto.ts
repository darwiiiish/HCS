import { Equals } from 'class-validator';

export class RebootDto {
  @Equals(true, { message: 'Confirm the server restart first.' })
  confirm!: boolean;
}
