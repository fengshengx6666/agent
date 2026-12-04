/**
 * 进程内存数据（演示用）。
 * 生产环境替换为数据库（如 SQLite/Postgres）。
 */
import { courses as seedCourses } from '../data/seeds.js'
import { knowledgeBases as seedKb } from '../data/seeds.js'
import { reviewItems as seedReview } from '../data/seeds.js'
import { users as seedUsers } from '../data/seeds.js'

export const state = {
  courses: [...seedCourses],
  courseSeq: 100,
  courseFlags: {}, // courseId -> 'published' | 'offline' | 'normal'
  knowledgeBases: [...seedKb],
  reviewItems: [...seedReview],
  users: [...seedUsers],
  userSeq: 100,
  kbSeq: 100,
  reviewSeq: 100
}
