"""Development seed data for the Task Management System.

Creates a realistic dataset (users, teams, projects, tasks, comments,
attachments, notifications and activity) so every dashboard has content.
The projects are student-level class projects so the demo is easy to follow.
Run with:  python manage.py seed
"""
import uuid
from datetime import date, datetime, time, timedelta

from werkzeug.security import generate_password_hash

from config.settings import config
from database import transaction

TODAY = date.today()


def day(offset: int) -> date:
    return TODAY + timedelta(days=offset)


def stamp(days_ago: float, hour: int = 10) -> datetime:
    return datetime.combine(TODAY - timedelta(days=days_ago), time(hour, 0))


USERS = [
    # name, email, role, job_title, password, status
    ("Aarthi Menon", "admin@tms.dev", "admin", "Class In-charge, CSE", "Admin@123", "active"),
    ("Kavya Reddy", "manager@tms.dev", "manager", "Programme Manager, CSE", "Manager@123", "active"),
    ("Rohit Sharma", "rohit@tms.dev", "project_lead", "CSE, Final Year", "Manager@123", "active"),
    ("Neha Kapoor", "neha@tms.dev", "project_lead", "IT, Final Year", "Manager@123", "active"),
    ("Aditya Rao", "aditya@tms.dev", "team_member", "CSE, Final Year", "Member@123", "active"),
    ("Sneha Iyer", "sneha@tms.dev", "team_member", "CSE, Final Year", "Member@123", "active"),
    ("Karan Patel", "karan@tms.dev", "team_member", "IT, Final Year", "Member@123", "active"),
    ("Meera Nair", "meera@tms.dev", "team_member", "CSE, Third Year", "Member@123", "active"),
    ("Vikram Singh", "vikram@tms.dev", "team_member", "IT, Third Year", "Member@123", "active"),
    ("Priya Desai", "priya@tms.dev", "team_member", "CSE, Second Year", "Member@123", "active"),
    ("Arjun Mehta", "arjun@tms.dev", "team_member", "CSE, Second Year", "Member@123", "active"),
    ("Ananya Bose", "ananya@tms.dev", "team_member", "IT, Second Year", "Member@123", "active"),
    ("Rahul Verma", "rahul@tms.dev", "team_member", "CSE, Second Year", "Member@123", "inactive"),
]

# Team leadership is independent of the account role: any active user can lead a
# team, so several of these leads are plain team members.
TEAMS = [
    ("Design Team", "Makes the screens, colours and layouts for our class projects.",
     "sneha", ["sneha", "ananya", "priya", "aditya"]),
    ("Website Team", "Builds the pages that students see and use.",
     "aditya", ["aditya", "arjun", "sneha"]),
    ("Backend Team", "Handles the database and the code that runs on the server.",
     "karan", ["karan", "vikram", "priya"]),
    ("Testing Team", "Checks that everything works before we submit or demo.",
     "meera", ["meera", "vikram", "arjun"]),
]

PROJECTS = [
    ("College Event Website", "A simple website for our college tech fest where students can "
     "see the schedule, register for events and find the venue.", "rohit", -45, 25, "active",
     ["Website Team", "Design Team"]),
    ("Library Book Tracker", "A small app to keep track of library books: who borrowed them, "
     "when they are due and which ones are late.", "rohit", -30, 60, "active",
     ["Website Team", "Testing Team"]),
    ("Student Attendance System", "A web page where teachers mark daily attendance and each "
     "student can see their own attendance percentage.", "neha", -75, 18, "active",
     ["Backend Team", "Testing Team"]),
    ("Personal Portfolio Website", "My own portfolio with an about page, my skills and a few "
     "class projects, built with HTML and CSS.", "neha", -8, 80, "planning",
     ["Design Team"]),
    ("Quiz App for Class", "A multiple-choice quiz app with ten questions, a timer and a score "
     "screen at the end.", "rohit", -130, -12, "completed",
     ["Backend Team"]),
    ("Hostel Mess Menu App", "Shows the weekly hostel mess menu and lets students rate each "
     "meal from one to five stars.", "neha", -20, 45, "on_hold",
     ["Backend Team", "Website Team"]),
]

TASKS = [
    # project, title, description, priority, status, start, deadline, assignee key
    ("College Event Website", "List all the events for the fest",
     "Write down every event with its time and venue in one list so we can build the page.",
     "High", "Completed", -45, -30, "sneha"),
    ("College Event Website", "Draw the home page layout",
     "Sketch the home page on paper, then make a simple version of it in Figma.",
     "High", "Completed", -40, -15, "sneha"),
    ("College Event Website", "Build the top navigation bar",
     "Add links for Home, Events, Schedule and Contact that also work on a phone.",
     "High", "In Progress", -20, 5, "aditya"),
    ("College Event Website", "Create the event registration form",
     "A form with name, roll number, email and event choice, plus a thank-you message.",
     "Medium", "In Progress", -12, 9, "arjun"),
    ("College Event Website", "Check the form labels and colours",
     "Make sure every input has a label and the text is easy to read for everyone.",
     "Medium", "Under Review", -10, 2, "sneha"),
    ("College Event Website", "Add a contact section",
     "Show the student coordinators' names and phone numbers at the bottom of the page.",
     "Low", "To Do", -3, 18, "priya"),
    ("College Event Website", "Write simple text for the site",
     "Rewrite the event descriptions in short, easy sentences for the website.",
     "Low", "To Do", -1, 21, "ananya"),
    ("College Event Website", "Fix the logo size on mobile",
     "The college logo looks stretched on small screens; make it resize properly.",
     "Low", "Completed", -25, -18, "aditya"),

    ("Library Book Tracker", "Write down the book list",
     "Collect the book names, authors and number of copies we have in the library.",
     "High", "In Progress", -28, -4, "arjun"),
    ("Library Book Tracker", "Add a borrow book button",
     "When a student clicks it, save the book and set a due date of 14 days later.",
     "High", "To Do", -10, 12, "vikram"),
    ("Library Book Tracker", "Make the search box work",
     "Search books by name or author and show only the matching books.",
     "Medium", "Under Review", -20, 3, "ananya"),
    ("Library Book Tracker", "Show late return reminders",
     "Highlight books that are past their due date in red on the book list.",
     "Medium", "In Progress", -15, 16, "aditya"),
    ("Library Book Tracker", "Test with 20 fake books",
     "Add 20 sample books and check that adding, searching and returning all work.",
     "High", "To Do", -5, 30, "meera"),
    ("Library Book Tracker", "Take screenshots for the report",
     "Capture the main screens for our project report and the final presentation.",
     "Low", "To Do", -2, 40, "ananya"),
    ("Library Book Tracker", "Fix the date picker on iPhone",
     "The date picker opens off the screen; check it on a small phone and fix it.",
     "Medium", "Completed", -22, -9, "arjun"),
    ("Library Book Tracker", "Final check before demo",
     "Run through the demo steps once with the team and fix anything that breaks.",
     "Medium", "Under Review", -8, -1, "meera"),

    ("Student Attendance System", "List the classes and subjects",
     "Make a list of each class, subject and teacher for the attendance sheet.",
     "High", "Completed", -75, -60, "priya"),
    ("Student Attendance System", "Design the attendance table",
     "A table with student names and a present/absent button for each class day.",
     "High", "Completed", -60, -35, "karan"),
    ("Student Attendance System", "Save attendance to the database",
     "Store each day's attendance so the data is not lost when the page reloads.",
     "High", "In Progress", -35, 4, "karan"),
    ("Student Attendance System", "Calculate attendance percentage",
     "Show each student's percentage and mark anything below 75% in red.",
     "High", "In Progress", -30, -6, "vikram"),
    ("Student Attendance System", "Add a student login page",
     "Students log in with their roll number and see only their own attendance.",
     "Medium", "Under Review", -28, 8, "priya"),
    ("Student Attendance System", "Write the setup steps",
     "Explain how to install and run the project for the teacher's demo.",
     "Medium", "To Do", -4, 14, "vikram"),
    ("Student Attendance System", "Test on the college Wi-Fi",
     "Check that the app loads on the college network and on a phone.",
     "Medium", "To Do", -2, 10, "meera"),
    ("Student Attendance System", "Remove the old sample data",
     "Delete the test students and marks before the final submission.",
     "Low", "To Do", -1, 20, "karan"),

    ("Personal Portfolio Website", "Write about myself",
     "A short about section: my course, college, interests and what I want to learn.",
     "Medium", "In Progress", -7, 6, "sneha"),
    ("Personal Portfolio Website", "Pick colours and fonts",
     "Choose two colours and one font that look clean on both phone and laptop.",
     "Medium", "To Do", -4, 12, "sneha"),
    ("Personal Portfolio Website", "Add my class projects",
     "List three class projects with one line explaining what each one does.",
     "Low", "To Do", -2, 25, "ananya"),
    ("Personal Portfolio Website", "Look at other student portfolios",
     "Check five portfolios made by other students and note what looks good.",
     "Low", "Completed", -8, -2, "priya"),

    ("Quiz App for Class", "Write 10 quiz questions",
     "Create ten multiple-choice questions from the last unit with four options each.",
     "High", "Completed", -120, -70, "karan"),
    ("Quiz App for Class", "Show the score at the end",
     "After the last question, show the correct answers and the final score.",
     "Medium", "Completed", -100, -60, "vikram"),
    ("Quiz App for Class", "Add a timer for each question",
     "Give 30 seconds per question and move to the next one when the time is up.",
     "Low", "Completed", -90, -40, "priya"),

    ("Hostel Mess Menu App", "Collect the weekly mess menu",
     "Ask the mess office for this week's breakfast, lunch and dinner menu.",
     "Medium", "Completed", -20, -12, "priya"),
    ("Hostel Mess Menu App", "Show today's menu on the home page",
     "Display only today's meals at the top and the full week below.",
     "High", "To Do", -6, 18, "karan"),
    ("Hostel Mess Menu App", "Add a rating button",
     "Let students rate each meal from one to five stars after they eat.",
     "Low", "To Do", -3, 30, "ananya"),
]

COMMENTS = [
    ("Build the top navigation bar", "sneha",
     "I put the new menu design in our shared Figma file — the spacing is final now.", 6, 9),
    ("Build the top navigation bar", "aditya",
     "Nav bar works down to small phone screens. Still need to fix the focus outline.", 4, 15),
    ("Build the top navigation bar", "rohit",
     "Nice work. Please check it on a tablet before Friday's review.", 3, 11),
    ("Check the form labels and colours", "sneha",
     "Labels are added on the registration form. The grey hint text is still a bit light.", 2, 14),
    ("Save attendance to the database", "karan",
     "Saving works now and the attendance stays after a page refresh.", 5, 10),
    ("Save attendance to the database", "neha",
     "Can we also keep a note of which teacher marked the attendance?", 3, 16),
    ("Calculate attendance percentage", "vikram",
     "Percentages are correct for everyone. Two students with no records show 0% — needs a fix.", 2, 9),
    ("Write down the book list", "arjun",
     "Added 40 books to the list. The reference section is still missing.", 7, 13),
    ("Write down the book list", "rohit",
     "This is past its deadline — let's start with just the books from our own department.", 1, 10),
    ("Final check before demo", "meera",
     "Borrow and return both work. Search needs one more check with capital letters.", 2, 17),
    ("Add a contact section", "priya",
     "I have the coordinator names; I still need the phone numbers from the event committee.", 4, 12),
    ("Test with 20 fake books", "meera",
     "Added 20 sample books; three of them show the wrong due date.", 1, 11),
]

ATTACHMENTS = [
    ("Build the top navigation bar", "aditya", "nav-bar-notes.md",
     "text/markdown", "# Navigation bar notes\n\n- Links: Home, Events, Schedule, Contact\n"
     "- Mobile: hamburger menu below 640px\n- Focus outline: 2px blue, 2px offset\n"),
    ("Final check before demo", "meera", "demo-checklist.csv", "text/csv",
     "step,owner,status\nAdd a book,arjun,passed\nSearch a book,ananya,in progress\n"
     "Borrow a book,vikram,pending\nReturn a book,meera,passed\n"),
]

NOTIFICATIONS = [
    ("aditya", "You were assigned “Build the top navigation bar” in College Event Website.", "/tasks", 0, 5),
    ("arjun", "Rohit Sharma commented on “Write down the book list”.", "/tasks", 0, 6),
    ("meera", "“Final check before demo” is due tomorrow.", "/tasks", 0, 7),
    ("karan", "“Save attendance to the database” is due in 4 days.", "/tasks", 1, 8),
    ("rohit", "Sneha Iyer submitted “Check the form labels and colours” for review.", "/tasks", 0, 9),
    ("neha", "Vikram Singh found a problem with the attendance percentages.", "/tasks", 0, 10),
    ("admin", "Weekly report is ready in Reports → Project completion.", "/reports", 0, 8),
    ("sneha", "You were added to the team “Design Team”.", "/team", 1, 11),
    ("priya", "Neha Kapoor assigned you “Add a student login page”.", "/tasks", 1, 12),
    ("vikram", "“Write the setup steps” was moved to To Do.", "/tasks", 1, 14),
]


def run_seed():
    config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    with transaction() as cur:
        cur.execute("SET FOREIGN_KEY_CHECKS = 0")
        for table in ("activity_logs", "notifications", "attachments", "comments", "tasks",
                      "project_teams", "team_members", "projects", "teams", "users"):
            cur.execute(f"DELETE FROM {table}")
            cur.execute(f"ALTER TABLE {table} AUTO_INCREMENT = 1")
        cur.execute("SET FOREIGN_KEY_CHECKS = 1")

        # ---- users -----------------------------------------------------
        user_ids = {}
        for name, email, role, title, password, status in USERS:
            cur.execute(
                """INSERT INTO users (name, email, password_hash, role, account_status, job_title, created_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (name, email, generate_password_hash(password), role, status, title, stamp(70, 9)),
            )
            user_ids[email.split("@")[0]] = cur.lastrowid

        # ---- teams -----------------------------------------------------
        team_ids = {}
        for name, description, lead_key, members in TEAMS:
            cur.execute(
                """INSERT INTO teams (team_name, description, lead_id, created_by, created_at)
                   VALUES (%s, %s, %s, %s, %s)""",
                (name, description, user_ids[lead_key], user_ids["admin"], stamp(65, 10)),
            )
            team_ids[name] = cur.lastrowid
            for member in members:
                cur.execute(
                    "INSERT INTO team_members (team_id, user_id, joined_at) VALUES (%s, %s, %s)",
                    (team_ids[name], user_ids[member], stamp(64, 11)),
                )

        # ---- projects --------------------------------------------------
        project_ids = {}
        for name, description, manager, start, deadline, status, teams in PROJECTS:
            cur.execute(
                """INSERT INTO projects (project_name, description, manager_id, start_date,
                                         deadline, status, created_by, created_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                (name, description, user_ids[manager], day(start), day(deadline), status,
                 user_ids[manager], stamp(abs(start) + 2, 9)),
            )
            project_ids[name] = cur.lastrowid
            for team in teams:
                cur.execute(
                    "INSERT INTO project_teams (project_id, team_id) VALUES (%s, %s)",
                    (project_ids[name], team_ids[team]),
                )

        # ---- tasks -----------------------------------------------------
        task_ids = {}
        for (project, title, description, priority, status, start, deadline,
             assignee) in TASKS:
            manager_key = next(p[2] for p in PROJECTS if p[0] == project)
            completed_at = stamp(3, 16) if status == "Completed" else None
            cur.execute(
                """INSERT INTO tasks (project_id, assigned_to, created_by, title, description,
                                      priority, status, start_date, deadline, completed_at,
                                      created_at, updated_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (project_ids[project], user_ids[assignee], user_ids[manager_key], title,
                 description, priority, status, day(start), day(deadline), completed_at,
                 stamp(abs(start) + 1, 10), stamp(1, 12)),
            )
            task_ids[title] = cur.lastrowid

        # ---- comments --------------------------------------------------
        for title, author, body, days_ago, hour in COMMENTS:
            cur.execute(
                """INSERT INTO comments (task_id, user_id, comment_text, created_at)
                   VALUES (%s, %s, %s, %s)""",
                (task_ids[title], user_ids[author], body, stamp(days_ago, hour)),
            )

        # ---- attachments -----------------------------------------------
        for title, uploader, filename, mimetype, content in ATTACHMENTS:
            stored = f"{uuid.uuid4().hex}{'.md' if filename.endswith('.md') else '.csv'}"
            path = config.UPLOAD_DIR / stored
            path.write_text(content, encoding="utf-8")
            cur.execute(
                """INSERT INTO attachments (task_id, uploaded_by, file_name, file_path,
                                            file_size, file_type, uploaded_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (task_ids[title], user_ids[uploader], filename, stored,
                 len(content.encode("utf-8")), mimetype, stamp(2, 13)),
            )

        # ---- notifications ---------------------------------------------
        for user_key, message, link, is_read, days_ago in NOTIFICATIONS:
            cur.execute(
                """INSERT INTO notifications (user_id, message, link, is_read, created_at)
                   VALUES (%s, %s, %s, %s, %s)""",
                (user_ids[user_key], message, link, is_read, stamp(days_ago, 9)),
            )

        # ---- activity log ----------------------------------------------
        seeds = [
            ("admin", "Signed in", "auth", None),
            ("rohit", "Created project College Event Website", "project", "College Event Website"),
            ("rohit", "Created task “Build the top navigation bar”", "task",
             "Build the top navigation bar"),
            ("sneha", "Updated task “Check the form labels and colours”", "task",
             "Check the form labels and colours"),
            ("aditya", "Moved “Build the top navigation bar” to In Progress", "task",
             "Build the top navigation bar"),
            ("neha", "Created project Student Attendance System", "project",
             "Student Attendance System"),
            ("karan", "Commented on “Save attendance to the database”", "task",
             "Save attendance to the database"),
            ("vikram", "Moved “Calculate attendance percentage” to In Progress", "task",
             "Calculate attendance percentage"),
            ("meera", "Uploaded demo-checklist.csv", "attachment", "Final check before demo"),
            ("admin", "Created user Ananya Bose", "user", None),
            ("admin", "Created team Testing Team", "team", None),
            ("priya", "Commented on “Add a contact section”", "task", "Add a contact section"),
            ("arjun", "Moved “Fix the date picker on iPhone” to Completed", "task",
             "Fix the date picker on iPhone"),
            ("rohit", "Updated project Library Book Tracker", "project", "Library Book Tracker"),
            ("neha", "Signed in", "auth", None),
        ]
        entity_lookup = {**project_ids, **task_ids}
        for i in range(48):
            user_key, action, entity_type, entity_key = seeds[i % len(seeds)]
            days_ago = (i * 0.29) % 13.5
            cur.execute(
                """INSERT INTO activity_logs (user_id, action, entity_type, entity_id,
                                              ip_address, created_at)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (user_ids[user_key], action, entity_type,
                 entity_lookup.get(entity_key) if entity_key else None,
                 "127.0.0.1", stamp(days_ago, 9 + (i % 9))),
            )

    print(f"Seeded {len(USERS)} users, {len(TEAMS)} teams, {len(PROJECTS)} projects, "
          f"{len(TASKS)} tasks, {len(COMMENTS)} comments, {len(ATTACHMENTS)} attachments.")
    print("Sign in with admin@tms.dev / Admin@123, manager@tms.dev / Manager@123, "
          "rohit@tms.dev / Manager@123 or aditya@tms.dev / Member@123")


if __name__ == "__main__":
    run_seed()
