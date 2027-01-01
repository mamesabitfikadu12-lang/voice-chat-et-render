<?php
session_start();

class Api {
    private $conn;
    private $userId;
    private $servername = ''; // Your database server
    private $username = ''; // Your database username
    private $password = ''; // Your database password
    private $dbname = ''; // Your database name    

    public function __construct() {
        try {
            $this->conn = mysqli_connect($this->servername, $this->username, $this->password, $this->dbname);
            if ($this->conn->connect_error) {
                throw new Exception("Connection failed: " . $this->conn->connect_error);
            }
        } catch (Exception $e) {
            error_log("Database connection error: " . $e->getMessage());
            die("An issue occurred. Please try again later.");
        }
    }

    public function isUser(): bool {

        // Check is a registered member    
        if (isset($_SESSION['uid'])) { // as example with session userid
            $this->userId = $_SESSION['uid']; // Set the Userid
            return true;
        }
        return false;
    }

    public function checkMulti(): int|bool {
    $sql = "SELECT id FROM dailywheel_user WHERE uid = ? AND created = ? AND week_round = ?";
        $stmt = $this->conn->prepare($sql);
        $date = date('Y-m-d', time());
        $week_round = date('W');
        $stmt->bind_param("sss", $this->userId, $date, $week_round);
        $stmt->execute();
        $result = $stmt->get_result();
        if (!$result->num_rows) {
            $sql2 = "SELECT id FROM dailywheel_user WHERE uid = ? AND week_round = ? AND collected = 1";
            $stmt2 = $this->conn->prepare($sql2);
            $stmt2->bind_param("ss", $this->userId, $week_round);
            $stmt2->execute();
            $result2 = $stmt2->get_result();
            return $result2->num_rows;
        }
        return false;
    }

    public function setPlay(int $win, $multi, int $wheel): array|bool {
        $state = false;
        $gid = $this->Tan();
        $sql = "INSERT INTO dailywheel_user (uid, win, multi, wheel, gid, created, week_round) VALUES (?, ?, ?, ?, ?, ?, ?)";
        $stmt = $this->conn->prepare($sql);
        $date = date('Y-m-d', time());
        $week_round = date('W');
        $stmt->bind_param("sssssss", $this->userId, $win, $multi, $wheel, $gid, $date, $week_round);
        if ($stmt->execute()) {
            $state = true;
        }
        $stmt->close();
        return ['state' => $state, 'gid' => $gid];
    }

    public function checkGame(string $gid): bool {
        $sql = "SELECT win, multi FROM dailywheel_user WHERE uid = ? AND gid = ? AND collected = 0 LIMIT 1";
        $stmt = $this->conn->prepare($sql);
        $stmt->bind_param("ss", $this->userId, $gid);
        $stmt->execute();
        $result = $stmt->get_result();
        if ($result->num_rows > 0) {
            $windata = $result->fetch_assoc();
            $bookamount = $windata['win'] * $windata['multi'];

            // Book User amount / Points
            $sql = "UPDATE user SET points = points + ? WHERE uid = ?"; // declare your user table and the credits / points field
            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param("ss", $bookamount, $this->userId);            
            if ($stmt->execute()) {

                // if you have a seperate bookinglist add the database insert here.

                // Begin update dailywheel data
                $sql2 = "UPDATE dailywheel_user SET collected = 1 WHERE gid = ?";
                $stmt2 = $this->conn->prepare($sql2);
                $stmt2->bind_param("s", $gid);
                if ($stmt2->execute()) {
                    return true;
                }
                // End update dailywheel data
            }
        }
        return false;
    }

    private function Tan(): string {
        $signs = array_merge(range('A','Z'), range('a','z'), range(0, 9));
        shuffle($signs);
        $signs = implode('', $signs);
        return substr($signs, 0, 15);
    }

}