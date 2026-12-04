"""数据库初始化：建表 + 灌演示数据（与 docs/design/db/script.sql & init_data.sql 对齐）。

用法：
    python -m rbac.bootstrap            # 建表 + 幂等灌种子数据
    python -m rbac.bootstrap --tables   # 仅建表
"""
import argparse
from datetime import datetime

from .db import Base, SessionLocal, engine
from .models import (
    ChatMessage,
    ChatSession,
    Course,
    KnowledgeBase,
    ReviewItem,
    User,
)


def create_all() -> None:
    Base.metadata.create_all(bind=engine)


def seed() -> None:
    """幂等灌数（INSERT OR REPLACE 语义：按 id 存在则跳过）。"""
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            db.add_all([
                User(id=1, username="xiaoming", nickname="小明", phone="13800008888",
                      role="学员", disabled=0, created_at=datetime(2026, 11, 1, 9)),
                User(id=2, username="wanglaoshi", nickname="王老师", phone="13900001234",
                      role="讲师", disabled=0, created_at=datetime(2026, 11, 15, 14, 30)),
                User(id=3, username="admin", nickname="运营小美", phone="13700005678",
                      role="管理员", disabled=0, created_at=datetime(2026, 10, 20, 10)),
                User(id=4, username="testuser", nickname="测试用户", phone="13600000000",
                      role="学员", disabled=1, created_at=datetime(2026, 11, 28, 16, 45)),
                User(id=5, nickname="微信用户", wechat_openid="demo-openid",
                      role="学员", disabled=0, created_at=datetime(2026, 12, 1, 8, 12)),
            ])
            db.flush()  # FK 立即约束：父表先落（无 relationship，UOW 不做跨表排序）

        if db.query(Course).count() == 0:
            db.add_all([
                Course(id=1, title="React 18 深入实战：从组件设计到工程化", short="React 18 深入实战",
                       category="前端", emoji="⚛️", progress=72, lessons=48, level="中级",
                       price=199, free=False, author_id=None, flag="normal"),
                Course(id=2, title="TypeScript 工程实战手册", short="TypeScript 工程实战",
                       category="前端", emoji="📘", progress=35, lessons=36, level="中级",
                       price=159, free=False, author_id=2, flag="published"),
                Course(id=3, title="Python 数据分析零基础入门", short="Python 数据分析入门",
                       category="数据", emoji="🐍", progress=91, lessons=52, level="入门",
                       price=0, free=True, author_id=None, flag="normal"),
                Course(id=4, title="数据结构与算法可视化精讲", short="数据结构与算法精讲",
                       category="基础", emoji="🧮", progress=48, lessons=60, level="进阶",
                       price=249, free=False, author_id=2, flag="normal"),
                Course(id=5, title="MySQL 实战：索引与慢查询优化", short="MySQL 索引优化",
                       category="后端", emoji="🗄️", progress=12, lessons=28, level="中级",
                       price=129, free=False, author_id=None, flag="offline"),
            ])
            db.flush()

        if db.query(KnowledgeBase).count() == 0:
            db.add_all([
                KnowledgeBase(id=1, name="前端课程知识库", dify_id="kb_fe_001", owner_id=2,
                              doc_count=128, status="运行中"),
                KnowledgeBase(id=2, name="后端 & 数据库知识库", dify_id="kb_be_002", owner_id=None,
                              doc_count=76, status="运行中"),
                KnowledgeBase(id=3, name="算法题库知识库", dify_id="kb_ds_003", owner_id=2,
                              doc_count=210, status="同步中"),
                KnowledgeBase(id=4, name="AI 应用知识库", dify_id="kb_ai_004", owner_id=None,
                              doc_count=34, status="草稿"),
            ])
            db.flush()

        if db.query(ReviewItem).count() == 0:
            db.add_all([
                ReviewItem(id=1, type="课程资料", title="React 18 第 9 讲 PPT",
                           submitted_by=1, status="待审核"),
                ReviewItem(id=2, type="问答帖", title="关于课程退款流程的讨论",
                           submitted_by=1, status="待审核"),
                ReviewItem(id=3, type="知识库文档", title="MySQL 慢查询优化.pdf",
                           submitted_by=2, status="已通过", reviewed_by=3,
                           reviewed_at=datetime(2026, 12, 1, 18)),
                ReviewItem(id=4, type="问答帖", title="某竞品引流广告",
                           submitted_by=None, status="已驳回", reviewed_by=3,
                           reviewed_at=datetime(2026, 12, 1, 12),
                           review_note="含引流外链，违反社区规范"),
            ])
            db.flush()

        if db.query(ChatSession).count() == 0:
            s = ChatSession(id=1, user_id=1, title="React 学习路线咨询",
                            dify_conversation_id="dify_conv_0001")
            db.add(s)
            db.flush()
            db.add_all([
                ChatMessage(id=1, session_id=1, role="user",
                            content="怎么学 React 18 比较好？从哪入手？"),
                ChatMessage(id=2, session_id=1, role="assistant",
                            content="建议按组件设计 → 状态管理 → 工程化 推进。推荐课程 ::course:1::，"
                                    "配合 ::course:2:: 补 TypeScript。",
                            course_refs="[1,2]"),
                ChatMessage(id=3, session_id=1, role="user",
                            content="那我需要学完 TypeScript 再看 React 吗？"),
                ChatMessage(id=4, session_id=1, role="assistant",
                            content="不必完全学完，掌握类型基础即可。可并行推进 ::course:1::。",
                            course_refs="[1]"),
            ])

        db.commit()
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="学研汇 RBAC 数据库初始化")
    parser.add_argument("--tables-only", action="store_true", help="仅建表，不灌数据")
    args = parser.parse_args()

    create_all()
    if args.tables_only:
        print("[rbac.bootstrap] 建表完成")
        return
    seed()
    print("[rbac.bootstrap] 建表 + 种子数据完成（幂等：已有数据时跳过灌数）")


if __name__ == "__main__":
    main()
