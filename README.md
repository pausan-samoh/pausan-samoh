# Fauzan Samoh · Full Stack Developer

สวัสดีครับ ผมเป็นนักศึกษาชั้นปีที่ 3 สาขา Intelligent Information Technology มหาวิทยาลัยวลัยลักษณ์ กำลังมองหาที่ฝึกสหกิจด้าน Full Stack Development **พร้อมเริ่มงานวันที่ 12 เมษายน 2570 (12 April 2027)**

ตอนปีหนึ่ง ผมเรียนรู้ Laravel และ GitHub จากรุ่นพี่ในทีมไอทีขององค์การนักศึกษา (WUSAB) ระหว่างช่วยทำเว็บเลือกตั้งและเว็บกิจกรรม พอขึ้นปีสอง ผมได้ลองพัฒนา SLGE Services ด้วยตัวเองทั้งระบบ ตั้งแต่หน้าเช็กอินของนักศึกษาไปจนถึงระบบหลังบ้านสำหรับเจ้าหน้าที่

**[ดูผลงานทั้ง 10 โปรเจกต์](https://pausan-samoh.github.io/pausan-samoh/#work)** · [เรซูเม่ (PDF)](dist/assets/resume/Resume_Sy.pdf) · [fauzan.samoh@gmail.com](mailto:fauzan.samoh@gmail.com)

## ผลงานที่อยากให้ลองดู

### [SLGE Services](https://slgeservices.wu.ac.th/) · PHP และ Laravel

ผมพัฒนาระบบให้นักศึกษาเช็กอินกิจกรรม รับใบรับรองอัตโนมัติ และจองห้องได้ในเว็บเดียว ส่วนเจ้าหน้าที่ใช้จัดการประวัตินักศึกษาและบันทึกเวลาทำงานล่วงเวลา

รายละเอียดหนึ่งที่ผมใส่ใจคือขั้นตอนจองห้อง ผมวางรายการวันที่มีคนจองแล้วไว้ข้างช่องเลือกห้อง นักศึกษาจึงเช็กวันว่างได้ก่อนกรอกรายละเอียดกิจกรรม

[![หน้าจอจองห้องของ SLGE Services ที่แสดงวันที่จองไม่ได้ข้างช่องเลือกห้อง](dist/assets/projects/slge/room-booking.webp)](dist/assets/projects/slge/room-booking.webp)

### [Fresh Start Event](https://freshstartevent.wu.ac.th/) · PHP

นักศึกษาใหม่แต่ละกลุ่มมีกำหนดการต่างกัน ผมใช้ PHP อ่านตารางจากเอกสารที่ผู้จัดงานมีอยู่แล้ว เมื่อนักศึกษากรอกรหัสของตัวเอง เว็บจะแสดงกิจกรรมวันนี้ของกลุ่มนั้นไว้เหนือตารางรวม

### [Sum Sun](https://sumsun-rho.vercel.app/) · โปรเจกต์ส่วนตัว

ผมทำเว็บนี้ไว้จดรายรับรายจ่ายของตัวเอง โดยวางกราฟแยกหมวดค่าใช้จ่ายไว้ข้างรายการล่าสุด เวลาเห็นว่ายอดหมวดไหนสูง ผมก็ไล่ดูได้ทันทีว่าใช้เงินไปกับอะไร

## ตอนนี้ผมกำลังทำอะไร

ผมกับเพื่อนอีกสองคนกำลังพัฒนาเครื่องมือถอดปริมาณวัสดุจากแบบจำลองอาคาร (BIM) ผมเขียนกฎคำนวณ **27 ข้อ** ด้วย Python ใช้ Pydantic ตรวจข้อมูล และแปลงหน่วยให้ตรงกันก่อนคำนวณ

อีกส่วนที่ผมรับผิดชอบคือการใช้ FastAPI เชื่อมขั้นตอนอ่านข้อมูลจาก Navisworks คำนวณปริมาณ จับคู่ราคาวัสดุ และส่งออกบัญชีแสดงปริมาณงานและราคา (BOQ) เป็น JSON

## เครื่องมือที่ผมใช้

| งาน | เทคโนโลยี |
| --- | --- |
| Frontend | React, Next.js, TypeScript, Tailwind CSS |
| Backend | PHP, Laravel, Python, FastAPI, Spring Boot |
| ฐานข้อมูล | MySQL, MongoDB |
| ทำงานร่วมกับทีม | Git, GitHub, Docker, Jira |

## ติดต่อเรื่องสหกิจ

ช่วงสหกิจ ผมอยากฝึกอ่านโค้ดที่คนอื่นเขียน แลกเปลี่ยนความคิดเห็นตอนรีวิวโค้ด และช่วยทีมทดสอบระบบก่อนเปิดใช้งานจริง ถ้าทีมของคุณเปิดรับนักศึกษาสหกิจ ติดต่อผมได้ที่ [fauzan.samoh@gmail.com](mailto:fauzan.samoh@gmail.com) ครับ

<details>
<summary>เกี่ยวกับเว็บไซต์พอร์ตโฟลิโอและวิธีเปิดในเครื่อง</summary>

ผมเขียน [เว็บไซต์พอร์ตโฟลิโอ](https://pausan-samoh.github.io/pausan-samoh/) ด้วย [HTML](dist/index.html), [CSS](dist/css/styles.css) และ [JavaScript](dist/js/script.js) โดยใช้ [GitHub Actions](.github/workflows/deploy-pages.yml) เผยแพร่โฟลเดอร์ `dist/` บน GitHub Pages

เปิด `dist/index.html` ได้โดยตรง หรือรันคำสั่งนี้จากโฟลเดอร์หลักของโปรเจกต์

```sh
python -m http.server 4173 --directory dist
```

จากนั้นเปิด [localhost:4173](http://localhost:4173)

</details>
